# VendaFácil PDV 1.0.47

Instalada no caixa do James em 29/11/2026, às 14h15 em Querência (UTC−04).

## O que mudou

### Grade do PDV (o gargalo do bipe)

- Os cards da vitrine são criados **uma vez por carga** e reaproveitados na busca: cada tecla deixou de redesenhar os ~640 cards.
- O Enter do bipe não reconstrói a grade: adicionar ao carrinho e limpar o campo não custam mais uma renderização completa.
- Enquanto o operador digita um código de barras (só dígitos, 6 ou mais), a grade fica **parada de propósito** — o bipe não filtra a lista.
- As animações de layout dos cards (`layout` do Framer Motion dentro de `AnimatePresence mode="popLayout"`) saíram; hover e toque continuam animados.
- **Nenhum produto foi escondido**: a lista inteira continua na tela e alcançável por rolagem, como antes.

### Servidor do PDV

- As chamadas ao Mercado Pago saíram do event loop (`asyncio.to_thread`): status do PIX, criação da cobrança, polling de 4 s e confirmação não travam mais as outras rotas do caixa.
- A chave PIX e o `collector_id` do Mercado Pago ficam em cache de memória por **5 minutos** — o `/api/pix/mp/status` deixou de bater na API do MP a cada carga da tela.
- O status da licença (`/api/ativacao/status`) também roda fora do loop quando precisa revalidar no painel.
- Respostas acima de 1 KB passam a ser comprimidas (gzip): a lista de produtos caiu de 412 KB para 29 KB.

## Medição

Mesmo PC, mesma cópia do perfil do caixa, Edge headless a 1440×900. Bipe do código `7896002111508` (13 dígitos):

| Etapa | 1.0.45 | 1.0.47 |
| --- | --- | --- |
| 1º dígito | 132 ms | 9 ms |
| 2º dígito | 118 ms | 7 ms |
| 3º dígito | 95 ms | 3 ms |
| 4º dígito | 75 ms | 22 ms |
| Digitação completa | 4.125 ms | 182 ms |
| Enter (adiciona + limpa a busca) | 990 ms | 387 ms |

Digitação por nome: primeira tecla 1.204 ms → 54 ms; segunda 940 ms → 211 ms; com a lista curta, 89 ms.

Rotas do servidor:

| Rota | 1.0.45 | 1.0.47 |
| --- | --- | --- |
| `GET /api/pix/mp/status` | 604–978 ms | 5–7 ms |
| `GET /api/produtos?ativos=true` | 209–314 ms · 412 KB | 106 ms · 29 KB |
| `GET /api/produtos` com o status do MP em andamento | 308 ms | 105 ms |

## Verificação

- **599** testes de backend aprovados (9 de homologação fora da seleção).
- **28** testes de navegador aprovados em 1,1 min na mesma máquina (antes: 3,6 min).
- Instalação conferida no caixa: `/health` em 1.0.47, dois processos, um heartbeat por ciclo, janela do caixa aberta e heartbeat de 10 s.

## Aviso de instalação

O instalador usa `restartreplace`: se o `VendaFacilPDV.exe` estiver em uso durante a cópia, ele deixa o executável novo como `is-*.tmp` e grava `PendingFileRenameOperations` no registro. Nesta instalação o app foi religado no meio do processo, o exe não foi trocado e o `.tmp` (com o binário novo) foi aplicado à mão, com a chave do registro limpa em seguida.

Antes de instalar: pare o `VendaFacilPDV`, **não o abra até o instalador terminar** e confira no fim `(Get-FileHash "C:\Program Files\VendaFacilPDV\VendaFacilPDV.exe").Hash` contra o hash do build.

| Artefato instalado | SHA-256 |
| --- | --- |
| `VendaFacilPDV-Setup-1.0.47.exe` | `F9C1F6727C40ED2FD2FBD55B409D0623278A11688720CBD7DC2B80A39418E853` |
| `VendaFacilPDV.exe` | `0608658D2465DA0618EFA310974F30DDC5A43237B1C8A7DE001DE0C06DB0CA23` |
