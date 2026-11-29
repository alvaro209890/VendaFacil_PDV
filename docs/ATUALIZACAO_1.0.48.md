# VendaFácil PDV 1.0.48

Instalada no caixa do James em 29/11/2026, às 15h15 em Querência (UTC−04).

## Defeitos corrigidos

### 1. Venda com NFC-e segurava o caixa inteiro

`POST /api/vendas/checkout` transmitia a nota à SEFAZ **dentro do event loop**: enquanto a
SEFAZ respondia (~1 s medido nas notas autorizadas; até 30 s com a SEFAZ lenta), todas as
outras rotas do caixa ficavam paradas — heartbeat, consulta de produtos, PIX e a própria tela.
A transmissão agora roda em thread (`asyncio.to_thread`) e o servidor continua atendendo.

### 2. Fiscal manual travava do mesmo jeito

As rotas de NFC-e (`emitir`, `consultar`, `cancelar`) e de NF-e (`emitir`, `consultar`) faziam
a chamada bloqueante dentro do loop. Também passaram a rodar em thread.

### 3. Segunda janela do caixa

Clicar no atalho com o PDV no ar abria outra janela do Edge no mesmo perfil: duas telas,
dois `POST /api/heartbeat` por ciclo e o operador sem saber em qual estava vendendo. Agora o
launcher detecta a janela aberta e não abre outra; ao subir, fecha as janelas antigas do app
e abre **uma** já na versão servida.

### 4. `/api/auth/me` dava 500 com token antigo

Token emitido antes de o campo `nome` existir derrubava a rota com `KeyError`. Agora cai para
o usuário/e-mail do próprio token.

### 5. Instalador podia deixar a versão velha no ar (e travar em instalação remota)

O `[Files]` usava `restartreplace`: com o PDV em uso durante a cópia, o Inno não trocava o
`.exe`, deixava `is-*.tmp` e `PendingFileRenameOperations`, e o `/health` continuava na versão
anterior (foi o que aconteceu na instalação da 1.0.47). Agora o instalador **fecha o PDV antes
de copiar** (`taskkill` no `PrepareToInstall`) e não usa mais `restartreplace`.

Na mesma rodada apareceu o segundo defeito: com `CloseApplications=yes`, uma instalação
silenciosa por SSH (sessão 0) **travava** antes de copiar — o Inno tentava fechar aplicativos em
uso e ficava esperando uma janela que ninguém vê. O instalador passou a usar
`CloseApplications=no` (o fechamento é feito pelo `[Code]`) e instala sem `/NOCLOSEAPPLICATIONS`.

### 6. Modal do extrato sem papel de diálogo

O extrato do cliente era um modal sem `role="dialog"` (leitor de tela não anunciava a janela)
e o teste automatizado usava locator ambíguo. O modal agora é `role="dialog"` com
`aria-modal`/`aria-label`, e o teste aponta para ele.

## Verificação

- **599** testes de backend aprovados (9 de homologação fora da seleção).
- **130** testes de navegador aprovados (4,6 min), incluindo fiscal, PIX, Point, fiado,
  importação de XML, layout e extrato do cliente.
- Instalação feita com o instalador novo: o `PrepareToInstall` derrubou o PDV com o app **aberto**,
  a cópia trocou o executável (hash conferido) e **não** sobrou `PendingFileRenameOperations`.
- `/health` 1.0.48 no caixa, dois processos, heartbeat de 10 s e vendas fechando.

| Artefato instalado | SHA-256 |
| --- | --- |
| `VendaFacilPDV-Setup-1.0.48.exe` | `2ADF09EB94EFBA9C83777B4E6131F265DBDFCD821694EE4069D5F646C5F483A2` |
| `VendaFacilPDV.exe` | `6309F05C2E6663931AB5AE1B0C68C7C91C8FE04AB4EAC64ED80F5203F066F008` |
