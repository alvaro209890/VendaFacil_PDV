import os
import hashlib
import hmac
import re
import secrets
import time
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from database import db
from paths import DATA_DIR

router = APIRouter()


def _resolver_jwt_secret() -> bytes:
    """Segredo do JWT estável entre reinícios.

    1. VENDAFACIL_JWT_SECRET (env) — preferível no Render/servidor.
    2. Arquivo persistido em DATA_DIR — gerado uma vez no primeiro boot.
    Sem isso, um segredo novo a cada reinício deslogaria todos os usuários.
    """
    env = os.environ.get("VENDAFACIL_JWT_SECRET")
    if env:
        return env.encode()
    key_file = DATA_DIR / "jwt_secret.key"
    if key_file.exists():
        return key_file.read_text().strip().encode()
    novo = secrets.token_hex(32)
    key_file.write_text(novo)
    try:
        os.chmod(key_file, 0o600)
    except OSError:
        pass
    return novo.encode()


JWT_SECRET = _resolver_jwt_secret()
TOKEN_EXPIRE_HOURS = 720  # 30 dias
_relogio = time.time
_falhas_login: dict[str, tuple[int, float]] = {}
_ESPERAS_LOGIN = (30, 60, 120, 300, 900)


def _espera_login(usuario: str) -> int:
    _, until = _falhas_login.get(usuario, (0, 0.0))
    falta = until - _relogio()
    return max(1, int(falta)) if falta > 0 else 0


def _anota_falha_login(usuario: str) -> None:
    count, until = _falhas_login.get(usuario, (0, 0.0))
    agora = _relogio()
    if until > agora:
        return
    count += 1
    espera = _ESPERAS_LOGIN[min(count - 5, len(_ESPERAS_LOGIN) - 1)] if count >= 5 else 0
    _falhas_login[usuario] = (count, agora + espera)


_SENHAS_FRACAS = {
    "senha", "1234", "12345", "123456", "12345678", "123456789",
    "password", "qwerty", "admin", "admin123", "vendafacil", "00000000",
}


def _limpa_falha_login(usuario: str) -> None:
    _falhas_login.pop(usuario, None)


def _senha_fraca(senha: str, usuario: str) -> str | None:
    if len(senha) < 8:
        return "Senha precisa de pelo menos 8 caracteres."
    if senha.lower() in _SENHAS_FRACAS or senha.lower() == usuario.lower():
        return "Senha muito fraca."
    return None

# ── Models ──

class LoginRequest(BaseModel):
    usuario: str | None = Field(default=None, min_length=3, max_length=120)
    email: str | None = Field(default=None, min_length=3, max_length=120)
    senha: str = Field(min_length=1, max_length=128)

class RegistroRequest(BaseModel):
    usuario: str | None = Field(default=None, min_length=3, max_length=120)
    email: str | None = Field(default=None, min_length=3, max_length=120)
    nome: str = Field(min_length=1, max_length=80)
    senha: str = Field(min_length=1, max_length=128)

# ── Helpers ──

def _hash_senha(senha: str) -> str:
    salt = secrets.token_hex(16)
    h = hashlib.pbkdf2_hmac("sha256", senha.encode(), salt.encode(), 200_000)
    return f"{salt}${h.hex()}"

def _verificar_senha(senha: str, hash_str: str) -> bool:
    salt, stored = hash_str.split("$", 1)
    h = hashlib.pbkdf2_hmac("sha256", senha.encode(), salt.encode(), 200_000)
    return hmac.compare_digest(h.hex(), stored)

def _gerar_jwt(payload: dict) -> str:
    import base64, json
    header = base64.urlsafe_b64encode(json.dumps({"alg": "HS256", "typ": "JWT"}).encode()).rstrip(b"=").decode()
    body = base64.urlsafe_b64encode(json.dumps(payload).encode()).rstrip(b"=").decode()
    sig_raw = hmac.new(JWT_SECRET, f"{header}.{body}".encode(), hashlib.sha256).digest()
    sig = base64.urlsafe_b64encode(sig_raw).rstrip(b"=").decode()
    return f"{header}.{body}.{sig}"

def _verificar_jwt(token: str) -> dict | None:
    import base64, json
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return None
        header, body, sig = parts
        expected = base64.urlsafe_b64encode(
            hmac.new(JWT_SECRET, f"{parts[0]}.{parts[1]}".encode(), hashlib.sha256).digest()
        ).rstrip(b"=").decode()
        if not hmac.compare_digest(sig, expected):
            return None
        payload = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
        if payload.get("exp", 0) < datetime.now(timezone.utc).timestamp():
            return None
        return payload
    except Exception:
        return None

def _agora() -> str:
    return datetime.now(timezone.utc).isoformat()


def _usuario(data: LoginRequest | RegistroRequest) -> str:
    valor = (data.usuario or data.email or "").strip().lower()
    if not valor:
        raise HTTPException(status_code=422, detail="Usuário não informado.")
    return valor


def _user_response(user: dict) -> dict:
    usuario = user.get("usuario") or user.get("email", "")
    return {"id": user["id"], "usuario": usuario, "email": usuario, "nome": user["nome"]}


def _token_user(user: dict) -> dict:
    exp = datetime.now(timezone.utc) + timedelta(hours=TOKEN_EXPIRE_HOURS)
    usuario = user.get("usuario") or user.get("email")
    return {
        "sub": str(user["id"]),
        "usuario": usuario,
        "email": usuario,
        "nome": user["nome"],
        "iat": int(datetime.now(timezone.utc).timestamp()),
        "exp": int(exp.timestamp()),
    }

# ── Rotas ──

@router.post("/login")
async def login(data: LoginRequest) -> dict:
    import conta as conta_mod
    usuario = _usuario(data)

    if db.modo_consulta and db.backup_recuperacao is None:
        raise HTTPException(status_code=503, detail="Nenhum backup válido disponível para consultar.")
    if conta_mod.licenca_obrigatoria() and not db.modo_consulta:
        try:
            st = conta_mod.ativar(usuario, data.senha)
            if st.get("bloqueado"):
                raise HTTPException(status_code=403, detail=st.get("motivo", "Conta bloqueada."))
            user = db.upsert_user(usuario, st.get("nome_loja") or usuario, _hash_senha(data.senha), _agora())
        except ConnectionError as exc:
            st = conta_mod.status()
            if st.get("bloqueado"):
                raise HTTPException(status_code=403, detail=str(exc))
            user = db.get_user_by_usuario(usuario)
            if not user or not _verificar_senha(data.senha, user["senha_hash"]):
                raise HTTPException(status_code=503, detail="Sem internet. Faça o primeiro login online com a conta do painel.")
        except ValueError as exc:
            raise HTTPException(status_code=401, detail=str(exc))
    else:
        espera = _espera_login(usuario)
        if espera:
            raise HTTPException(status_code=429, detail=f"Muitas tentativas. Espere {espera} segundos.")
        user = db.get_user_by_usuario(usuario)
        if not user or not _verificar_senha(data.senha, user["senha_hash"]):
            _anota_falha_login(usuario)
            raise HTTPException(status_code=401, detail="Usuário ou senha incorretos.")
        _limpa_falha_login(usuario)

    if not db.modo_consulta:
        db.update_last_login(usuario, _agora())
    token = _gerar_jwt(_token_user(user))
    return {"token": token, "user": _user_response(user)}

@router.post("/registro")
async def registro(data: RegistroRequest, request: Request) -> dict:
    import conta as conta_mod
    if conta_mod.licenca_obrigatoria():
        raise HTTPException(status_code=403, detail="Registro local desativado. Use o usuário criado no painel.")
    if db.tem_usuario():
        header = request.headers.get("Authorization", "")
        token = header[7:] if header.startswith("Bearer ") else ""
        if not token or not _verificar_jwt(token):
            raise HTTPException(status_code=401, detail="Registro fechado. Entre com um usuário existente.")
    lic = conta_mod.status()
    if lic.get("bloqueado"):
        raise HTTPException(status_code=403, detail=lic.get("motivo", "Sistema não ativado."))

    usuario = _usuario(data)
    motivo = _senha_fraca(data.senha, usuario)
    if motivo:
        raise HTTPException(status_code=400, detail=motivo)

    hash_senha = _hash_senha(data.senha)
    user = db.create_user(usuario, data.nome, hash_senha, _agora())
    if not user:
        raise HTTPException(status_code=409, detail="Este usuário já está cadastrado.")

    exp = datetime.now(timezone.utc) + timedelta(hours=TOKEN_EXPIRE_HOURS)
    token = _gerar_jwt({
        "sub": str(user["id"]),
        "usuario": user.get("usuario") or user.get("email"),
        "email": user.get("usuario") or user.get("email"),
        "nome": user["nome"],
        "iat": int(datetime.now(timezone.utc).timestamp()),
        "exp": int(exp.timestamp()),
    })
    return {"token": token, "user": _user_response(user)}

# ── Senha própria do painel (Dashboard/Relatórios) ──
# O app inteiro fica logado por 30 dias com a conta da loja; o Dashboard mostra
# faturamento e lucro, então tem uma senha separada, só do dono. O token do
# painel é curto (minutos), assinado com o mesmo segredo do JWT e amarrado ao
# usuário logado. Nada de senha em claro: só o hash PBKDF2 em config_loja.

PAINEL_TOKEN_MINUTOS = 10
PAINEL_MIN_CARACTERES = 10


class PainelSenhaRequest(BaseModel):
    senha: str = Field(min_length=1, max_length=128)


class PainelNovaSenhaRequest(BaseModel):
    senha: str = Field(min_length=1, max_length=128)
    senha_atual: str | None = Field(default=None, max_length=128)


def _painel_hash() -> str:
    return str(db.get_config_loja().get("dashboard_senha_hash") or "")


def _senha_painel_fraca(senha: str) -> str | None:
    """Senha do dono: 10+ caracteres e pelo menos três tipos de caractere."""
    if len(senha) < PAINEL_MIN_CARACTERES:
        return f"A senha do painel precisa de pelo menos {PAINEL_MIN_CARACTERES} caracteres."
    if senha.lower() in _SENHAS_FRACAS or senha.lower() == "painel":
        return "Senha muito fraca."
    classes = sum(bool(re.search(padrao, senha)) for padrao in (
        r"[a-z]", r"[A-Z]", r"\d", r"[^A-Za-z0-9]",
    ))
    if classes < 3:
        return "Use pelo menos três tipos: maiúsculas, minúsculas, números e símbolo."
    return None


def _user_id_do_token(request: Request) -> int:
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Token não informado.")
    payload = _verificar_jwt(auth[7:])
    if not payload:
        raise HTTPException(status_code=401, detail="Token inválido ou expirado.")
    return int(payload["sub"])


def _identificador_hash_painel(senha_hash: str) -> str:
    return hmac.new(JWT_SECRET, senha_hash.encode(), hashlib.sha256).hexdigest()


def _painel_token(user_id: int, senha_hash: str) -> tuple[str, int]:
    agora = datetime.now(timezone.utc)
    exp = int((agora + timedelta(minutes=PAINEL_TOKEN_MINUTOS)).timestamp())
    token = _gerar_jwt({
        "sub": str(user_id),
        "escopo": "painel",
        "credencial": _identificador_hash_painel(senha_hash),
        "iat": int(agora.timestamp()),
        "exp": exp,
    })
    return token, exp


def _verificar_painel_token(token: str, user_id: int) -> dict | None:
    payload = _verificar_jwt(token)
    if not payload or payload.get("escopo") != "painel":
        return None
    if str(payload.get("sub")) != str(user_id):
        return None
    if not hmac.compare_digest(str(payload.get("credencial", "")), _identificador_hash_painel(_painel_hash())):
        return None
    return payload


def exigir_painel(request: Request, user_id: int) -> None:
    """Barra as rotas do dono quando a loja configurou a senha do painel."""
    if not _painel_hash():
        return  # instalação sem senha de painel: comportamento antigo
    token = request.headers.get("X-Painel-Token", "")
    if not token or not _verificar_painel_token(token, user_id):
        raise HTTPException(status_code=403, detail={
            "codigo": "painel_senha_necessaria",
            "mensagem": "Painel protegido. Informe a senha do painel para continuar.",
        })


@router.get("/painel/status")
async def painel_status(request: Request) -> dict:
    user_id = _user_id_do_token(request)
    if not _painel_hash():
        return {"protegido": False, "liberado": True, "expira_em": None}
    payload = _verificar_painel_token(request.headers.get("X-Painel-Token", ""), user_id)
    return {
        "protegido": True,
        "liberado": bool(payload),
        "expira_em": payload.get("exp") if payload else None,
        **({"pedir_ao_abrir": True} if db.get_config_loja().get("recebimentos_titular") else {}),
    }


@router.post("/painel/entrar")
async def painel_entrar(data: PainelSenhaRequest, request: Request) -> dict:
    user_id = _user_id_do_token(request)
    hash_painel = _painel_hash()
    if not hash_painel:
        raise HTTPException(status_code=400, detail="O painel ainda não tem senha configurada.")
    chave = f"painel:{user_id}"
    espera = _espera_login(chave)
    if espera:
        raise HTTPException(status_code=429, detail=f"Muitas tentativas. Espere {espera} segundos.")
    if not _verificar_senha(data.senha, hash_painel):
        _anota_falha_login(chave)
        raise HTTPException(status_code=401, detail="Senha do painel incorreta.")
    _limpa_falha_login(chave)
    token, exp = _painel_token(user_id, hash_painel)
    return {"token": token, "expira_em": exp, "minutos": PAINEL_TOKEN_MINUTOS}


@router.put("/painel/senha")
async def painel_definir_senha(data: PainelNovaSenhaRequest, request: Request) -> dict:
    """Define a primeira senha ou troca a existente (senha atual ou sessão do painel)."""
    user_id = _user_id_do_token(request)
    atual = _painel_hash()
    if atual:
        token = request.headers.get("X-Painel-Token", "")
        autorizado = bool(_verificar_painel_token(token, user_id)) or bool(
            data.senha_atual and _verificar_senha(data.senha_atual, atual)
        )
        if not autorizado:
            raise HTTPException(status_code=403, detail="Informe a senha atual do painel.")
    if len(data.senha) < PAINEL_MIN_CARACTERES:
        raise HTTPException(
            status_code=400,
            detail=f"A senha do painel precisa de pelo menos {PAINEL_MIN_CARACTERES} caracteres.",
        )
    motivo = _senha_painel_fraca(data.senha)
    if motivo:
        raise HTTPException(status_code=400, detail=motivo)
    operador_hash = db.get_config_loja().get("recebimentos_operador_hash") or ""
    if operador_hash and _verificar_senha(data.senha, operador_hash):
        raise HTTPException(status_code=400, detail="A senha do titular deve ser diferente da senha do operador.")
    db.set_dashboard_senha(_hash_senha(data.senha), _agora())
    return {"ok": True, "protegido": True}


class AutorizadoresRecebimentosRequest(BaseModel):
    titular: str = Field(min_length=1, max_length=80)
    operador: str = Field(min_length=1, max_length=80)
    senha_titular: str | None = Field(default=None, max_length=128, repr=False)
    senha_operador: str = Field(min_length=1, max_length=128, repr=False)
    senha_atual: str | None = Field(default=None, max_length=128, repr=False)


def _verificar_tentativas(chave: str) -> None:
    espera = _espera_login(chave)
    if espera:
        raise HTTPException(status_code=429, detail=f"Muitas tentativas. Espere {espera} segundos.")


def exigir_senha_recebimentos(user_id: int, senha: str | None) -> str | None:
    cfg = db.get_config_loja()
    if not cfg.get("recebimentos_titular"):
        return None
    chave = f"recebimentos:{user_id}"
    _verificar_tentativas(chave)
    if not senha:
        raise HTTPException(status_code=403, detail="Informe a senha para autorizar o recebimento.")
    for nome, senha_hash in (
        (cfg["recebimentos_titular"], cfg.get("dashboard_senha_hash")),
        (cfg.get("recebimentos_operador"), cfg.get("recebimentos_operador_hash")),
    ):
        if nome and senha_hash and _verificar_senha(senha, senha_hash):
            _limpa_falha_login(chave)
            return nome
    _anota_falha_login(chave)
    raise HTTPException(status_code=403, detail="Senha incorreta.")


@router.get("/recebimentos/status")
async def recebimentos_status(request: Request) -> dict:
    _user_id_do_token(request)
    cfg = db.get_config_loja()
    return {
        "protegido": bool(cfg.get("recebimentos_titular")),
        "painel_protegido": bool(cfg.get("dashboard_senha_hash")),
        "titular": cfg.get("recebimentos_titular") or "",
        "operador": cfg.get("recebimentos_operador") or "",
    }


@router.put("/recebimentos/senha")
async def recebimentos_definir_senha(data: AutorizadoresRecebimentosRequest, request: Request) -> dict:
    user_id = _user_id_do_token(request)
    cfg = db.get_config_loja()
    painel = cfg.get("dashboard_senha_hash") or ""
    anterior_operador = cfg.get("recebimentos_operador_hash") or ""
    if painel:
        chave = f"painel:{user_id}"
        _verificar_tentativas(chave)
        if not data.senha_atual:
            raise HTTPException(status_code=403, detail="Informe a senha atual do titular.")
        if not _verificar_senha(data.senha_atual, painel):
            _anota_falha_login(chave)
            raise HTTPException(status_code=403, detail="Senha do titular incorreta.")
        _limpa_falha_login(chave)
    titular, operador = data.titular.strip(), data.operador.strip()
    if not titular or not operador or titular.casefold() == operador.casefold():
        raise HTTPException(status_code=400, detail="Informe dois nomes diferentes.")
    if not painel and not data.senha_titular:
        raise HTTPException(status_code=400, detail="Defina a senha do titular.")
    for senha in (data.senha_titular, data.senha_operador):
        if senha is not None and (motivo := _senha_painel_fraca(senha)):
            raise HTTPException(status_code=400, detail=motivo.replace("do painel ", ""))
    hash_titular = _hash_senha(data.senha_titular) if data.senha_titular else painel
    if _verificar_senha(data.senha_operador, hash_titular):
        raise HTTPException(status_code=400, detail="As duas senhas devem ser diferentes.")
    if not db.set_autorizadores_recebimentos(
        titular, operador, hash_titular, _hash_senha(data.senha_operador),
        (painel, anterior_operador), _agora(),
    ):
        raise HTTPException(status_code=409, detail="As senhas foram alteradas. Atualize a tela.")
    return {"ok": True, "protegido": True, "painel_protegido": True, "titular": titular, "operador": operador}


@router.get("/me")
async def me(request: Request) -> dict:
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Token não informado.")
    payload = _verificar_jwt(auth[7:])
    if not payload:
        raise HTTPException(status_code=401, detail="Token inválido ou expirado.")
    usuario = payload.get("usuario") or payload.get("email", "")
    # Token antigo (sem "nome") não pode derrubar a rota com 500: cai para o usuário.
    return {"user": {"id": payload["sub"], "usuario": usuario, "email": usuario,
                     "nome": payload.get("nome") or usuario}}
