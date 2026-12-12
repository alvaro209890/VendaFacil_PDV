# VendaFácil PDV 1.0.51

Instalada no caixa do James em 12/12/2026, no meio da tarde de sábado (servidor
de pé às 14h57 em Querência, UTC−04), em cima da 1.0.50.

## Defeito corrigido

### Importação de nota em KG travava no “Confirmar importação”

Na nota da FRICO (7 produtos novos, todos em **KG** — linguiça em bandeja), a
confirmação respondia 400 repetidas vezes (`request_id=86b38382f8f0`, 09h42 no
log do caixa): *“Informe embalagem, quantidade inteira e os dois preços maiores
que zero; estoque em UN.”* Nenhum dos 7 itens entrava, porque a importação é
atômica.

A cadeia: ao escolher **“Caixa fechada e unidade”** num item cuja nota veio em
KG, a tela mantinha `unidade_compra=KG` (vinda da nota) no campo “Nome da
embalagem” — ela só trocava esse campo quando estava vazio ou `UN`. A validação
do front também só barrava vazio/`UN`, então a confirmação era enviada; o
backend, porém, rejeita `UN/KG/G/LT/ML` como nome de embalagem
(`validar_embalagem`). A mensagem genérica não dizia **qual item** nem **qual
campo**, e o operador ficava preso clicando sem conseguir corrigir.

Correções:

1. **Tela** (`src/pages/Produtos.tsx`): `embalagemAoAbrir` troca a unidade de
   peso/volume/contagem (`UN/KG/G/LT/ML`) pela embalagem sugerida, pela do nome
   ou `CX` ao ativar “caixa fechada e unidade” (nos dois caminhos que fazem
   isso). A validação da tela agora espelha a do backend e nomeia o item e o
   valor errado antes do envio.
2. **Servidor** (`backend/produtos.py`): `validar_embalagem` dá uma mensagem por
   campo (estoque em UN, embalagem inválida com o valor, quantidade inteira,
   dois preços), e o confirmar de importação prefixa o nome do item — ex.:
   `Item “LINGUICA FRANCO BAND CONG”: Embalagem inválida (KG): informe o nome da
   embalagem vendida fechada (ex.: CX, FD, PCT), diferente de UN/KG/G/LT/ML.`

## Verificação

- **601** testes de backend aprovados (9 de homologação fora da seleção),
  incluindo 2 novos de regressão: nota em KG em modo embalagem reprova nomeando
  item e campo; o mesmo item com `CX` cria o produto vendendo caixa e unidade.
- Build do front e `eslint` limpos; `frontend-tests` de embalagem e
  janela-produto **11/11**. Os 14 testes de recibo/DANFE em Chromium falham por
  timeout do browser neste PC — `recibo.ts` e os testes de recibo não foram
  tocados por esta release.
- Roteiro contra o `.exe` buildado (`scripts/roteiro_exe.py --chromium`):
  **49 requisições HTTP, 0 respostas 5xx**, `/health` 1.0.51, e o reinício do
  executável preserva carrinho, vendas e XML fiscal.
- Instalação no James: Setup com exit 0 e hash do executável conferido no
  destino; o `.exe` da 1.0.50 ficou preservado em
  `C:\Users\james\VendaFacilPDV-1.0.50.exe.bak` para rollback. Depois:
  `/health` **1.0.51**, tarefa `VendaFacilPDV` **Running** com 2 processos,
  heartbeat de volta com 200 logo após o start (14h57) e **sem**
  `PendingFileRenameOperations` do VendaFacil.
- Banco: cópia tirada com o PDV parado, logo após o instalador e antes do
  primeiro boot da 1.0.51 — `integrity_check` ok, **844 produtos**. O backup
  automático de hoje às 06h10 tinha 843: o produto 844 (`sundei copo`) foi
  criado às 11h55 local, horas **antes** desta instalação. O instalador só
  troca o `.exe`; `database.py` não mudou nesta release.

| Artefato instalado | SHA-256 |
| --- | --- |
| `VendaFacilPDV-Setup-1.0.51.exe` | `B4AFC64BD61F3CA7ED46EA2E9C9AA8C2FFC2A2DA0160C052F9A8844D47D39F9F` |
| `VendaFacilPDV.exe` | `35762E5DDF4D7852AADB4A84840D59F8349E3987330D0C70C3A1AB4E6356187A` |
