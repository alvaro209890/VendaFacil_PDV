"""Produtos CRUD — VendaFácil PDV"""

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from auth import _verificar_jwt, _agora
from database import db, NotaEntradaDuplicada
import importacao_xml
import re

router = APIRouter()


def _get_user_id(request: Request) -> int:
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Token não informado.")
    payload = _verificar_jwt(auth[7:])
    if not payload:
        raise HTTPException(status_code=401, detail="Token inválido ou expirado.")
    return int(payload["sub"])


def _norm_unidade(valor: str | None, padrao: str = "UN") -> str:
    return importacao_xml.normalizar_unidade(valor, padrao)


def _fator(valor: float | None) -> float:
    try:
        v = float(valor or 1)
    except (TypeError, ValueError):
        v = 1
    return v if v > 0 else 1


def _ean(valor: str | None) -> str:
    limpo = (valor or "").strip()
    if limpo.upper().replace(" ", "") in ("SEMGTIN", ""):
        return ""
    return limpo


# ── Models ──

class FiscalMixin(BaseModel):
    """Campos fiscais para NFC-e (todos opcionais; usados na emissão)."""
    ncm: str | None = Field(default=None, max_length=8)
    cest: str | None = Field(default=None, max_length=9)
    cfop: str | None = Field(default=None, max_length=4)
    origem: str | None = Field(default=None, max_length=1)
    unidade_tributavel: str | None = Field(default=None, max_length=6)
    cst_csosn: str | None = Field(default=None, max_length=4)
    aliquota_icms: float | None = Field(default=None, ge=0, le=100)
    cst_pis: str | None = Field(default=None, max_length=2)
    aliquota_pis: float | None = Field(default=None, ge=0, le=100)
    cst_cofins: str | None = Field(default=None, max_length=2)
    aliquota_cofins: float | None = Field(default=None, ge=0, le=100)


class ProdutoCreate(FiscalMixin):
    model_config = {"allow_inf_nan": False}
    vende_por_unidade: bool = False
    preco_embalagem: float = Field(default=0, ge=0)
    preco_unidade: float = Field(default=0, ge=0)
    codigo_barras_unidade: str = Field(default="", max_length=60)
    nome: str = Field(min_length=1, max_length=120)
    categoria_id: int | None = Field(default=None)
    preco_custo: float = Field(default=0, ge=0)
    preco_venda: float = Field(default=0, ge=0)
    estoque: float = Field(default=0, ge=0)
    estoque_minimo: float = Field(default=5, ge=0)
    codigo_barras: str = Field(default="", max_length=60)
    unidade: str = Field(default="UN", max_length=10)
    unidade_compra: str = Field(default="", max_length=10)
    quantidade_por_embalagem: float = Field(default=1, gt=0)


class ProdutoUpdate(FiscalMixin):
    model_config = {"allow_inf_nan": False}
    vende_por_unidade: bool | None = None
    preco_embalagem: float | None = Field(default=None, ge=0)
    preco_unidade: float | None = Field(default=None, ge=0)
    codigo_barras_unidade: str | None = Field(default=None, max_length=60)
    nome: str | None = Field(default=None, min_length=1, max_length=120)
    categoria_id: int | None = Field(default=None)
    preco_custo: float | None = Field(default=None, ge=0)
    preco_venda: float | None = Field(default=None, ge=0)
    estoque: float | None = Field(default=None, ge=0)
    estoque_minimo: float | None = Field(default=None, ge=0)
    codigo_barras: str | None = Field(default=None, max_length=60)
    unidade: str | None = Field(default=None, max_length=10)
    unidade_compra: str | None = Field(default=None, max_length=10)
    quantidade_por_embalagem: float | None = Field(default=None, gt=0)
    ativo: int | None = Field(default=None, ge=0, le=1)


class ItemImportar(BaseModel):
    model_config = {"allow_inf_nan": False}
    vende_por_unidade: bool = False
    preco_embalagem: float = Field(default=0, ge=0)
    preco_unidade: float = Field(default=0, ge=0)
    confirmar_abertura: bool = False
    # Como o produto novo entra no estoque:
    # "unidade"   = comprei caixa, mas só vendo unidade → estoque em UN, sem preço de embalagem;
    # "embalagem" = vende a embalagem fechada e a unidade (exige os dois preços);
    # "fechada"  = vende só a embalagem; quantidade/custo conferidos na tela;
    # None        = regra antiga (vende_por_unidade decide).
    modo_entrada: str | None = None
    # Como a nota conta a quantidade (novos e reposições com estoque em UN):
    # True = cada unidade da nota é uma embalagem fechada (multiplica pelo fator);
    # False = a nota já vem em unidades soltas (600 UN = 600 latas). None = deduz
    # pela unidade da nota (UN = unidades soltas; CX/FD/... = embalagens).
    nota_em_embalagem: bool | None = None
    codigo_barras_unidade: str = Field(default="", max_length=60)
    unidade_xml: str | None = Field(default=None, max_length=10)
    valor_unitario_xml: float | None = Field(default=None, ge=0)

    produto_id: int | None = None        # None = criar produto novo
    nome: str = Field(min_length=1, max_length=120)
    codigo_barras: str = Field(default="", max_length=60)
    unidade: str = Field(default="UN", max_length=10)
    unidade_compra: str = Field(default="", max_length=10)
    quantidade_por_embalagem: float = Field(default=1, gt=0)
    quantidade: float = Field(gt=0)
    quantidade_xml: float | None = Field(default=None, gt=0)
    preco_custo: float = Field(default=0, ge=0)
    preco_venda: float = Field(default=0, ge=0)   # usado só ao criar novo
    atualizar_custo: bool = True
    ncm: str | None = Field(default=None, max_length=8)
    cfop: str | None = Field(default=None, max_length=4)


class ConfirmarImportacao(BaseModel):
    documento: str = Field(default="", max_length=60)   # nº/chave da NF-e
    chave: str = Field(default="", max_length=44)
    itens: list[ItemImportar] = Field(min_length=1)


class EntradaInput(BaseModel):
    model_config = {"allow_inf_nan": False}
    modo_entrada: str = Field(default="unidade", pattern="^(unidade|embalagem)$")
    quantidade: float = Field(gt=0)
    custo_unitario: float | None = Field(default=None, ge=0)
    observacao: str = Field(default="", max_length=200)


class AjusteInput(BaseModel):
    """Ajuste manual de estoque: baixa por perda/quebra ou acerto por inventário."""
    tipo: str = Field(pattern="^(perda|quebra|inventario)$")
    # perda/quebra: quantidade a baixar (>0). inventario: contagem real (>=0).
    quantidade: float = Field(ge=0)
    observacao: str = Field(default="", max_length=200)


# ── Rotas ──

def validar_embalagem(p: dict):
    if not p.get("vende_por_unidade"):
        return
    fator = p.get("quantidade_por_embalagem", 1)
    compra = (p.get("unidade_compra") or "").strip()
    if _norm_unidade(p.get("unidade")) != "UN":
        raise HTTPException(status_code=400, detail="Para vender embalagem e unidade, o estoque fica em UN: troque a unidade de estoque para UN.")
    if not compra or _norm_unidade(compra) in {"UN", "KG", "G", "LT", "ML"}:
        raise HTTPException(status_code=400, detail=(f"Embalagem inválida ({compra or 'vazia'}): informe o nome da embalagem vendida fechada "
            "(ex.: CX, FD, PCT), diferente de UN/KG/G/LT/ML."))
    if fator <= 0 or not float(fator).is_integer():
        raise HTTPException(status_code=400, detail="Quantidade por embalagem deve ser um número inteiro maior que zero.")
    if p.get("preco_embalagem", 0) <= 0 or p.get("preco_unidade", 0) <= 0:
        raise HTTPException(status_code=400, detail="Informe os dois preços maiores que zero: preço da embalagem e preço da unidade.")
    if p.get("codigo_barras_unidade") and p.get("codigo_barras_unidade") == p.get("codigo_barras"):
        raise HTTPException(status_code=400, detail="Os códigos da embalagem e da unidade devem ser diferentes.")


def validar_codigos(user_id: int, p: dict, produto_id: int | None = None):
    codigos = {_ean(p.get(c)) for c in ("codigo_barras", "codigo_barras_unidade")} - {""}
    for outro in db.list_produtos(user_id, ativos_only=True):
        if outro["id"] != produto_id and codigos.intersection({outro.get("codigo_barras"), outro.get("codigo_barras_unidade")}):
            raise HTTPException(status_code=409, detail="Já existe produto com este código de barras (embalagem ou unidade).")

@router.get("")
async def listar(request: Request, ativos: bool = True):
    user_id = _get_user_id(request)
    return {"produtos": db.list_produtos(user_id, ativos_only=ativos)}


@router.get("/{produto_id}")
async def obter(produto_id: int, request: Request):
    user_id = _get_user_id(request)
    p = db.get_produto(produto_id, user_id)
    if not p:
        raise HTTPException(status_code=404, detail="Produto não encontrado.")
    return {"produto": p}


@router.post("", status_code=201)
async def criar(data: ProdutoCreate, request: Request):
    user_id = _get_user_id(request)
    agora = _agora()
    validar_embalagem(data.model_dump())
    validar_codigos(user_id, data.model_dump())
    codigo = _ean(data.codigo_barras)
    if codigo and db.get_produto_by_codigo(user_id, codigo):
        raise HTTPException(status_code=409, detail="Já existe produto com este código de barras.")
    p = db.create_produto(
        user_id=user_id,
        nome=data.nome,
        categoria_id=data.categoria_id,
        preco_custo=data.preco_custo,
        preco_venda=data.preco_venda,
        estoque=data.estoque,
        estoque_minimo=data.estoque_minimo,
        codigo_barras=codigo,
        unidade=_norm_unidade(data.unidade),
        unidade_compra=_norm_unidade(data.unidade_compra, data.unidade),
        quantidade_por_embalagem=_fator(data.quantidade_por_embalagem),
        vende_por_unidade=data.vende_por_unidade, preco_embalagem=data.preco_embalagem,
        preco_unidade=data.preco_unidade, codigo_barras_unidade=_ean(data.codigo_barras_unidade),
        agora=agora,
        fiscais={k: v for k, v in data.model_dump(include=set(FiscalMixin.model_fields)).items() if v is not None},
    )
    return {"produto": p}


@router.put("/{produto_id}")
async def atualizar(produto_id: int, data: ProdutoUpdate, request: Request):
    user_id = _get_user_id(request)
    p = db.get_produto(produto_id, user_id)
    if not p:
        raise HTTPException(status_code=404, detail="Produto não encontrado.")

    updates = {k: v for k, v in data.model_dump().items() if v is not None}
    if updates.get("vende_por_unidade") and not p.get("vende_por_unidade"):
        if not all(k in updates for k in ("preco_embalagem", "preco_unidade")):
            raise HTTPException(status_code=400, detail="Ao ativar, informe os dois preços de venda.")
    validar_embalagem({**p, **updates})
    validar_codigos(user_id, {**p, **updates}, produto_id)
    for campo in ("codigo_barras", "codigo_barras_unidade"):
        if campo in updates:
            updates[campo] = _ean(updates[campo])
    if "unidade" in updates:
        updates["unidade"] = _norm_unidade(updates["unidade"])
    if "unidade_compra" in updates:
        updates["unidade_compra"] = _norm_unidade(updates["unidade_compra"], updates.get("unidade", p.get("unidade") or "UN"))
    if "quantidade_por_embalagem" in updates:
        updates["quantidade_por_embalagem"] = _fator(updates["quantidade_por_embalagem"])
    updates["atualizado_em"] = _agora()
    try:
        p = db.update_produto(produto_id, user_id, **updates)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"produto": p}


# ── Importação de XML (NF-e de entrada) ──

@router.post("/importar-xml/preview")
async def importar_xml_preview(request: Request):
    """Lê o XML da NF-e e devolve os itens já casados com o estoque atual."""
    user_id = _get_user_id(request)
    raw = await request.body()
    if not raw:
        raise HTTPException(status_code=400, detail="Envie o conteúdo do arquivo XML.")
    try:
        nfe = importacao_xml.parse_nfe(raw)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    itens = []
    for it in nfe["itens"]:
        match = db.get_produto_by_codigo(user_id, it["codigo_barras"]) if it["codigo_barras"] else None
        if not match and it.get("codigo_barras_trib"):
            # Ex.: a distribuidora põe o código do pacote em cEAN e o da lata em
            # cEANTrib; a loja cadastrou a lata. Casa pelo código da unidade.
            match = db.get_produto_by_codigo(user_id, it["codigo_barras_trib"])
        unidade_xml = _norm_unidade(it["unidade"])
        unidade_estoque = _norm_unidade(match.get("unidade") if match else unidade_xml)
        unidade_compra = _norm_unidade(match.get("unidade_compra") if match else unidade_xml, unidade_xml)
        fator_cadastro = _fator(match.get("quantidade_por_embalagem") if match else 1)
        if not match or unidade_xml == unidade_estoque:
            fator = 1
        elif unidade_xml == unidade_compra and unidade_compra != unidade_estoque:
            fator = fator_cadastro
        elif fator_cadastro > 1 and unidade_compra == unidade_estoque:
            fator = fator_cadastro
        else:
            fator = 1
        quantidade_xml = it["quantidade"]
        quantidade_estoque = round(quantidade_xml * fator, 4)
        # Custo de aquisição (valor + frete/seguro/outras/IPI/ST − desconto) por
        # unidade comercial da nota; dividido pelo fator vira custo da unidade de estoque.
        custo_nota = it.get("valor_unitario_efetivo", it["valor_unitario"])
        custo_unitario = round((custo_nota / fator) if fator else custo_nota, 4)
        despesas = it.get("despesas_unitarias", 0) or 0
        detalhe_custo = (f" (nota R$ {it['valor_unitario']:.4f} {'+ despesas' if despesas > 0 else '− desconto'} "
                         f"R$ {abs(despesas):.4f} por {unidade_xml})") if despesas else ""
        fator_sugerido = int(it.get("fator_sugerido") or 0)
        embalagem_sugerida = it.get("embalagem_no_nome") or ""
        # Nota em UN pode ser caixa fechada (distribuidora manda uCom=UN e o
        # preço é o da caixa). Só o operador confirma: aqui a tela é avisada
        # de todos os sinais, sem multiplicar nada por conta própria.
        sinais_embalagem = []
        if fator_sugerido > 1:
            sinais_embalagem.append(
                f"a nota declara {it.get('qtd_trib', 0):g} {it.get('unidade_trib') or unidade_xml} "
                f"para {quantidade_xml:g} {unidade_xml} ({fator_sugerido} por {unidade_xml})")
        if embalagem_sugerida:
            sinais_embalagem.append(f"o nome do item cita {embalagem_sugerida}")
        if unidade_xml != "UN" and unidade_xml in importacao_xml.UNIDADES_CONTAGEM:
            sinais_embalagem.append(f"a nota veio em {unidade_xml}")
        if not match and sinais_embalagem:
            sugestao = "embalagem" if fator_sugerido > 1 else "revisar"
        elif match:
            sugestao = "cadastro"
        else:
            sugestao = "unidades"
        mensagem_entrada = (
            f"{quantidade_xml:g} {unidade_xml} viram {quantidade_estoque:g} {unidade_estoque}"
            + (f" ({quantidade_xml:g} × {fator:g})" if fator and fator != 1 else "")
            + f"; custo de cada unidade R$ {custo_unitario:.4f}{detalhe_custo}."
            + (" Os dois preços de venda serão mantidos." if match and match.get("vende_por_unidade") else "")
        )
        itens.append({
            **it,
            "fator_entrada": fator,
            "vende_por_unidade": bool(match and match.get("vende_por_unidade")),
            "preco_embalagem": match.get("preco_embalagem", 0) if match else 0,
            "preco_unidade": match.get("preco_unidade", 0) if match else 0,
            "codigo_barras_unidade": (match.get("codigo_barras_unidade") or "") if match else it.get("codigo_barras_trib", ""),
            "perguntar_embalagem": bool(not match and sinais_embalagem),
            "embalagem_sugerida": embalagem_sugerida,
            "sugestao": sugestao,
            "sinais_embalagem": sinais_embalagem,
            "aviso_unidade": (
                f"A nota mandou a unidade “{it.get('unidade_original')}”, lida como {unidade_xml}."
                if it.get("unidade_original") and it.get("unidade_original") != unidade_xml else ""
            ),
            "mensagem_entrada": mensagem_entrada,
            "unidade_xml": unidade_xml,
            "unidade": unidade_estoque,
            "unidade_compra": unidade_compra,
            "quantidade_xml": quantidade_xml,
            "quantidade": quantidade_estoque,
            "valor_unitario_nota": it["valor_unitario"],
            "valor_unitario_xml": custo_nota,
            "valor_unitario": custo_unitario,
            "quantidade_por_embalagem": fator_cadastro if match else 1,
            "produto_id": match["id"] if match else None,
            "produto_nome": match["nome"] if match else None,
            "estoque_atual": match["estoque"] if match else 0,
            "preco_custo_atual": match["preco_custo"] if match else None,
            "preco_venda_atual": match["preco_venda"] if match else None,
            "acao": "atualizar" if match else "criar",
        })
    return {"emitente": nfe["emitente"], "numero": nfe["numero"],
            "chave": nfe["chave"], "ja_importada": bool(nfe["chave"]) and db.nota_entrada_importada(user_id, nfe["chave"]),
            "itens": itens}


@router.post("/importar-xml/confirmar")
async def importar_xml_confirmar(data: ConfirmarImportacao, request: Request):
    """Aplica a importação: dá entrada no estoque (existentes) e cria os novos."""
    user_id = _get_user_id(request)
    agora = _agora()
    doc = data.documento or ""
    chave = (data.chave or "").strip()
    if chave and (len(chave) != 44 or not chave.isdigit()):
        raise HTTPException(status_code=400, detail="Chave da NF-e inválida.")
    itens = []
    for item in data.itens:
        normalizado = item.model_dump()
        normalizado["codigo_barras"] = _ean(item.codigo_barras)
        normalizado["codigo_barras_unidade"] = _ean(item.codigo_barras_unidade)
        normalizado["unidade"] = _norm_unidade(item.unidade)
        normalizado["unidade_compra"] = _norm_unidade(item.unidade_compra, item.unidade)
        normalizado["quantidade_por_embalagem"] = _fator(item.quantidade_por_embalagem)
        existente = db.get_produto(item.produto_id, user_id) if item.produto_id else db.get_produto_by_codigo(user_id, normalizado["codigo_barras"])
        if not existente:
            # Produto novo: o código da unidade (ex.: cEANTrib da lata) não pode
            # ser de outro produto. A prévia já casa por ele; aqui só recusa.
            validar_codigos(user_id, normalizado)
        modo_entrada = (item.modo_entrada or "").strip().lower()
        if not existente and modo_entrada == "unidade":
            # Comprou em caixa, vende só unidade: estoque na unidade menor e
            # nenhum preço de embalagem. É o caso mais comum do mercadinho e
            # antes só existia pelo caminho "vende caixa e unidade".
            # Quantidade e custo chegam já convertidos pela tela (que mostra a
            # conta antes de confirmar); o servidor não refaz a conta por cima
            # do que o operador corrigiu.
            if item.quantidade_xml is None:
                raise HTTPException(
                    status_code=400,
                    detail=f"Item “{item.nome}”: informe a quantidade da nota.",
                )
            # A unidade final vem da tela (UN por padrão; o operador pode
            # trocar e a troca dele vale). Aqui só garante que não sobra preço
            # de embalagem no cadastro.
            normalizado["vende_por_unidade"] = False
            normalizado["preco_embalagem"] = 0
            normalizado["preco_unidade"] = 0
            if (item.nota_em_embalagem is not False
                    and _norm_unidade(item.unidade_xml) not in ("", "UN")):
                normalizado["unidade_compra"] = _norm_unidade(item.unidade_xml)
        elif not existente and item.vende_por_unidade:
            # Caixa + unidade sempre guarda estoque em UN, mesmo com a nota em CX
            # (a tela manda a unidade da nota e isso recusava toda nota em caixa).
            normalizado["unidade"] = "UN"
            try:
                validar_embalagem(normalizado)
            except HTTPException as exc:
                raise HTTPException(status_code=exc.status_code,
                                    detail=f"Item “{item.nome}”: {exc.detail}") from exc
            if not item.confirmar_abertura or item.quantidade_xml is None or item.valor_unitario_xml is None:
                raise HTTPException(
                    status_code=400,
                    detail=(f"Item “{item.nome}”: para vender a embalagem fechada e a unidade, "
                            "marque a confirmação de abertura e informe a quantidade da nota, "
                            "o custo por unidade e os dois preços de venda."),
                )
            em_embalagem = item.nota_em_embalagem
            if em_embalagem is None:
                em_embalagem = _norm_unidade(item.unidade_xml) != "UN"
            fator_nota = item.quantidade_por_embalagem if em_embalagem else 1
            normalizado["unidade"] = "UN"
            normalizado["quantidade"] = round(item.quantidade_xml * fator_nota, 4)
            normalizado["preco_custo"] = round(item.valor_unitario_xml / fator_nota, 4)
        elif existente and item.nota_em_embalagem is not None and item.quantidade_xml is not None:
            # A unidade escrita na nota não diz se o fornecedor contou a caixa
            # ou o conteúdo. A decisão explícita vale também para reposições.
            fator = (existente["quantidade_por_embalagem"] if existente.get("vende_por_unidade")
                     else item.quantidade_por_embalagem) if item.nota_em_embalagem else 1
            normalizado["quantidade"] = round(item.quantidade_xml * fator, 4)
            if item.valor_unitario_xml is not None:
                normalizado["preco_custo"] = round(item.valor_unitario_xml / fator, 4)
        elif existente and existente.get("vende_por_unidade") and item.unidade_xml and item.quantidade_xml is not None:
            un_xml = _norm_unidade(item.unidade_xml)
            fator = existente["quantidade_por_embalagem"] if un_xml == existente["unidade_compra"] else 1
            normalizado["quantidade"] = round(item.quantidade_xml * fator, 4)
            if item.valor_unitario_xml is not None:
                normalizado["preco_custo"] = round(item.valor_unitario_xml / fator, 4)
        elif not existente and modo_entrada != "fechada" and _norm_unidade(item.unidade_xml or item.unidade) == "UN" and item.quantidade_xml is not None:
            normalizado["quantidade"] = item.quantidade_xml
            normalizado["quantidade_por_embalagem"] = 1
        itens.append(normalizado)
    try:
        return db.importar_entrada_atomica(user_id, chave, doc, itens, agora)
    except NotaEntradaDuplicada as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


# ── Entrada manual de estoque + histórico ──

@router.post("/{produto_id}/entrada")
async def entrada_manual(produto_id: int, data: EntradaInput, request: Request):
    user_id = _get_user_id(request)
    produto = db.get_produto(produto_id, user_id)
    if not produto:
        raise HTTPException(status_code=404, detail="Produto não encontrado.")
    agora = _agora()
    fator = 1
    if data.modo_entrada == "embalagem":
        if not produto.get("vende_por_unidade") or not data.quantidade.is_integer():
            raise HTTPException(status_code=400, detail="Entrada por embalagem exige produto configurado e quantidade inteira.")
        fator = produto["quantidade_por_embalagem"]
    quantidade = data.quantidade * fator
    custo = data.custo_unitario / fator if data.custo_unitario is not None else None
    db.entrada_estoque(produto_id, user_id, quantidade, agora, novo_custo=custo)
    db.registrar_movimentacao(
        user_id, produto_id, "entrada", quantidade, agora,
        custo_unitario=custo, origem="manual", observacao=data.observacao or f"{data.quantidade:g} {produto['unidade_compra'] if fator != 1 else produto['unidade']}",
    )
    return {"produto": db.get_produto(produto_id, user_id)}


@router.post("/{produto_id}/ajuste")
async def ajuste_estoque(produto_id: int, data: AjusteInput, request: Request):
    """Ajusta o estoque manualmente.

    - perda/quebra: baixa `quantidade` do estoque (não pode passar do disponível).
    - inventario: define o estoque para a contagem real informada em `quantidade`,
      registrando a diferença como entrada (sobra) ou saída (falta).
    """
    user_id = _get_user_id(request)
    produto = db.get_produto(produto_id, user_id)
    if not produto:
        raise HTTPException(status_code=404, detail="Produto não encontrado.")
    agora = _agora()
    estoque_atual = float(produto["estoque"])

    if data.tipo == "inventario":
        diferenca = round(data.quantidade - estoque_atual, 4)
        db.definir_estoque(produto_id, user_id, data.quantidade, agora)
        if diferenca != 0:
            db.registrar_movimentacao(
                user_id, produto_id,
                "entrada" if diferenca > 0 else "saida", abs(diferenca), agora,
                origem="inventario",
                observacao=data.observacao or f"Inventário: contagem {data.quantidade} (antes {estoque_atual})",
            )
    else:  # perda | quebra
        if data.quantidade <= 0:
            raise HTTPException(status_code=400, detail="Informe a quantidade a baixar.")
        if data.quantidade > estoque_atual:
            raise HTTPException(
                status_code=400,
                detail=f"Não há estoque suficiente: tem {estoque_atual} {produto['unidade']}.",
            )
        db.definir_estoque(produto_id, user_id, estoque_atual - data.quantidade, agora)
        db.registrar_movimentacao(
            user_id, produto_id, "saida", data.quantidade, agora,
            origem=data.tipo, observacao=data.observacao or data.tipo.capitalize(),
        )

    return {"produto": db.get_produto(produto_id, user_id)}


@router.get("/{produto_id}/movimentacoes")
async def movimentacoes(produto_id: int, request: Request):
    user_id = _get_user_id(request)
    return {"movimentacoes": db.list_movimentacoes(user_id, produto_id)}


@router.delete("/{produto_id}")
async def desativar(produto_id: int, request: Request):
    """Desativa um produto (soft delete)."""
    user_id = _get_user_id(request)
    p = db.get_produto(produto_id, user_id)
    if not p:
        raise HTTPException(status_code=404, detail="Produto não encontrado.")
    db.update_produto(produto_id, user_id, ativo=0, atualizado_em=_agora())
    return {"ok": True}
