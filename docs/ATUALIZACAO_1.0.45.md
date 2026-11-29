# VendaFácil PDV 1.0.45

Instalada no caixa do James em 29/11/2026, às 13h04 em Querência (UTC−04).

## Contas a Receber

- Filtre por cliente, mês de origem da dívida, situação, forma recebida e pessoa que autorizou a baixa.
- Em **Acertar por cliente**, escolha **Acertar mês** e depois **Quitar mês** ou **Acerto parcial**. O mês segue a data da compra ou do lançamento no horário comercial de Mato Grosso.
- O acerto baixa somente as contas abertas do mês escolhido, da mais antiga para a mais nova. A operação grava todas as baixas juntas e reconhece uma repetição da mesma referência.
- Com **Gerar PIX com QR Code e copia e cola**, confira o crédito da loja e autorize a baixa com a senha. O QR usa a chave PIX configurada no PDV. Dinheiro, débito, crédito e PIX já recebidos podem ser registrados diretamente.

## Autorização

Em **Senhas de recebimentos**, o titular cadastra duas pessoas. A senha do titular serve para recebimentos, Dashboard e Relatórios. A segunda credencial serve para recebimentos. O Dashboard e os Relatórios pedem a senha do titular ao abrir.

O servidor exige a credencial em novos recebimentos individuais e mensais e na criação de cobranças. O histórico grava a pessoa que autorizou a baixa. Na Point, a baixa automática após aprovação preserva a pessoa que iniciou a cobrança. Registros anteriores preservam os dados históricos disponíveis.

## Verificação

- 598 testes de backend aprovados na suíte, com nove de homologação fora da seleção. O teste adicional de autoria na conciliação da Point passou em execução dedicada.
- No executável 1.0.45, o teste com banco descartável conferiu a quitação por uma pessoa, o acerto parcial por outra, o QR PIX e o bloqueio do Dashboard para a credencial de operador.
- O navegador conferiu filtros de cliente e mês, geração do QR, confirmação e exibição do saldo e da autoria.
- No caixa, a instalação conferiu a integridade do backup e preservou as contagens das tabelas comerciais durante a atualização.

| Artefato instalado | SHA-256 |
| --- | --- |
| `VendaFacilPDV-Setup-1.0.45.exe` | `D7845110B23C9555A815928C2424B36D41A661AC517C08F1CC6EC4C2886AA573` |
| `VendaFacilPDV.exe` | `96F31F707F6FA303A6B4988A3405F167AC89131BB56EA7CC44A4F336DE9215DE` |
