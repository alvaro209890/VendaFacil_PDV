# VendaFácil PDV 1.0.44

Instalada no caixa do James em **29/11/2026**, às **12h32 em Querência (UTC−04)**. A atualização da 1.0.42 para a 1.0.44 inclui as duas mudanças abaixo.

## Painel do dono

O **Dashboard** e os **Relatórios** pedem uma senha própria. A sessão libera essas telas por 10 minutos e pode ser encerrada com **Bloquear**. O login normal do PDV continua sendo usado para operar o caixa. A credencial inicial foi configurada na instalação e entregue separadamente.

Implementação em `946a255` (1.0.43). Veja o [manual do painel](MANUAL.md#painel-do-dono-com-senha-própria--1043).

## Acerto de fiado por cliente

Em **Contas a Receber**, encontre o cliente em **Acertar por cliente** e clique em **Acertar**. O campo começa com o saldo total. Informe o valor recebido e a forma de pagamento. Um recebimento parcial abate primeiro as contas mais antigas e deixa o saldo restante visível.

Implementação em `780e8c1` (1.0.44). Veja o [manual de acerto](MANUAL.md#acertar-a-dívida-de-um-cliente--1044).

## Validação

- 595 testes de backend aprovados na rodada do build. Nove ficaram fora daquela seleção. Os nove testes específicos de painel e acerto passaram na reconferência.
- No executável empacotado com banco descartável, as três rotas protegidas retornaram 403 sem a senha do painel e 200 após a liberação. O acerto parcial deixou o saldo esperado e um segundo recebimento quitou o restante.
- No caixa, o registro do Windows e o `/health` retornaram 1.0.44. A tarefa do PDV ficou ativa e o Edge do caixa carregou o bundle `index-DAkq0Xbq.js` em modo de impressão direta. A senha do painel ficou ativa no banco.
- O backup anterior à instalação e o banco em produção passaram em `PRAGMA integrity_check`. As contagens de vendas, produtos, clientes, contas a receber e movimentos de caixa coincidiram antes e depois da instalação.

| Artefato | SHA-256 |
| --- | --- |
| `VendaFacilPDV-Setup-1.0.44.exe` | `1997D6AAEC82041C2B1CAC83C516780E1D38F3AC3605E771D3E09109CB34AC49` |
| `VendaFacilPDV.exe` | `E9067F88A5CF0C9725BBE2DACF7722D93AF81C0328B7637DFAEB78DF5EBFD9DC` |

A aplicação foi atualizada entre vendas. A validação de acerto usou dados de teste.
