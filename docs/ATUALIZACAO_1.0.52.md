# VendaFácil PDV 1.0.52

Correção urgente de 25/12/2026, a partir de uma foto do caixa do James. Em cima
da 1.0.51.

## Defeito corrigido

### “Há uma cobrança aprovada sem venda” travava todo cartão novo

No caixa: total de R$ 45,50 no cartão, janela da Maquininha em erro com *“Há uma
cobrança aprovada sem venda. Conclua essa venda antes de cobrar de novo.”*
(`91e683d6f4e4`) e só o botão **Fechar**. O mesmo tinha acontecido em 06/12 e foi
resolvido à mão no banco.

A cadeia: quando a Point aprova, o servidor grava a cobrança e a tela registra a
venda em seguida. Quem ligava uma coisa à outra era só a memória da janela. Se ela
fecha, recarrega, o PC cai ou a operadora vai a **Produtos** acertar o estoque, o
vínculo se perde: a cobrança fica aprovada e sem venda. Desde então
`POST /api/maquininha/cobranca` recusava **qualquer** cartão (409), de qualquer
valor, para sempre, e a tela não tinha como resolver.

Correções:

1. **Tela** (`src/pages/PDV.tsx`): a recusa virou a janela **CARTÃO APROVADO SEM
   VENDA**, com valor, forma e hora do pagamento perdido, e duas saídas:
   - **É desta venda: registrar sem cobrar** — só aparece quando o valor é igual ao
     da venda (ou da parcela, com a mesma forma). Fecha a venda com aquele
     pagamento, inclusive o vínculo da NFC-e, e usa a forma que passou de verdade.
   - **É de outra venda: cobrar R$ …** — tira a trava e já envia a cobrança desta
     venda. Se o valor for igual, pede confirmação antes, para não cobrar o mesmo
     cliente duas vezes.
2. **Servidor** (`backend/mercadopago.py`, `backend/database.py`): o 409 leva a
   cobrança junto (`codigo: cobranca_sem_venda`);
   `POST /api/maquininha/cobrancas-sem-venda/{id}/liberar` marca a linha como
   `conferida`, sem apagar nem criar venda; `GET /api/maquininha/cobrancas-sem-venda`
   lista. Cobrança aprovada sem identificador não é mais gravada: nada conseguiria
   vinculá-la depois.
3. **Tela Maquininha**: lista **Cartões aprovados sem venda**, para conferir com o
   Mercado Pago o que foi liberado.

O banco não mudou de formato: dá para voltar à 1.0.51 sem migração.

### Carência da licença: de 30 para 60 dias

O painel de licenças está fora do ar desde 02/12/2026.
Com 30 dias, a loja em dia e com internet pararia de vender entre 01 e 02/01/2027
(`Sem validação há muito tempo`). Com 60, a folga vai até o fim de janeiro. Conta
bloqueada ou vencida no painel continua travando na hora.

Isso é folga, não conserto. O token que o PDV usa para revalidar vale 30 dias a
partir do último login com senha (`painel/main.py`, `validar_conta`): religar o
painel não basta se ele já venceu. Nesse caso é preciso **entrar de novo no PDV com
o login e a senha da loja**.

## Verificação

- Trava reproduzida no `.exe` 1.0.51 (mesma mensagem da foto) com dados descartáveis.
  Os mesmos dados abertos no `.exe` 1.0.52 publicado saem pelas duas opções da tela.
- Backend: **606** testes aprovados (9 de homologação fora da seleção), 5 novos.
- Tela: **138** testes de navegador aprovados, 6 novos em
  `e2e/cobranca-sem-venda.spec.ts` (mesmo valor sem cobrar de novo, valor diferente,
  confirmação, falha ao liberar, venda dividida e lista).
- Roteiro do executável com `--chromium`: 49 requisições HTTP, 0 respostas 5xx.
  Migração 1.0.51 → 1.0.52: contagens iguais antes e depois.
- Não testado: cobrança real na Point com esta versão.

Instalador gerado pelo Actions na tag `v1.0.52` e anexado à Release:

| Artefato | SHA-256 |
| --- | --- |
| `VendaFacilPDV-Setup-1.0.52.exe` | `AD0A63B436CC6FA71AF3228E16ED0472BD782311104C5EE9D84ECF2730AC05AD` |
| `VendaFacilPDV.exe` | `C1267148F526AF2506413C75AB36AD67FE591159FC6EFD790DDF4A47A042E1C9` |

## Instalação

Instalada no James em 25/12/2026, 14h57 no horário da loja, por cima da 1.0.51. `/health`
respondeu 1.0.52, a janela do caixa reabriu com o login mantido e o banco ficou com
integridade `ok` e as mesmas contagens de antes. Cópia do banco em
`dados\backups\manual-20261225-1457-antes-1.0.52`.

A cobrança presa **não** foi alterada: só a loja sabe de qual venda ela é. A tela
pergunta no próximo cartão. Falta confirmar a primeira cobrança real na Point com
esta versão.
