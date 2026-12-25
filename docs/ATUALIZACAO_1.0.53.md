# VendaFácil PDV 1.0.53

Correção de 25/12/2026, a partir do relato em áudio do caixa. Em cima da 1.0.52, que
dava saída para o cartão travado; esta ataca o que deixava o cartão sem venda.

## O que aconteceu no caixa

Dois clientes dividiram uma compra em débito e débito. O primeiro pagou. O segundo
desistiu do cartão e quis PIX. A operadora cancelou na maquininha e a tela só oferecia
**RETOMAR VENDA** no débito de novo. O registro mostra várias tentativas de débito
seguidas e, minutos depois, queda da internet com a cobrança aberta. A tela foi
recarregada, e a parte já paga ficou aprovada e sem venda.

## Defeitos corrigidos (`src/pages/PDV.tsx`, `src/lib/vendaAberta.ts`)

1. **A forma da parte que falta ficava trancada.** Depois da primeira tentativa, a
   divisão inteira era congelada. Agora só a parcela paga fica fixa (**Pago**). O que
   falta pode mudar de forma, de valor ou virar mais parcelas. Se nada foi pago, a
   divisão e o carrinho voltam a ser editáveis.
2. **A venda paga só existia na memória da janela.** Parcela paga, cartão aprovado e
   cobrança em andamento agora ficam guardados no computador (`localStorage`,
   `vf_venda_aberta_v1:<usuário>`), junto do carrinho. Recarregar, fechar a janela,
   reiniciar ou ir a Produtos devolve a venda como estava. Cobrança em andamento é
   consultada pelo mesmo identificador, sem criar outra. Vale também para o PIX automático.
3. **Sem internet, CANCELAR não soltava a tela.** Depois de duas consultas sem
   resposta, a janela fecha e a venda mostra a cobrança pendente. **RETOMAR VENDA**
   confere a mesma cobrança. Enquanto não há resposta, a forma não muda.
4. **Não havia como desistir de uma venda com parte paga.** A lixeira do carrinho agora
   avisa quanto já entrou e que é preciso devolver ao cliente. Confirmado, o cartão
   dessa venda sai da trava e continua listado em **Maquininha**. O sistema **não estorna**.
5. PIX que expirou aparecia como “PIX APROVADO, VENDA NÃO FECHOU”. O título agora diz
   que não foi pago.

O servidor e o banco não mudaram: dá para voltar à 1.0.52 sem migração.

## Limites

- QR de PIX já mostrado continua válido no Mercado Pago por até 30 minutos. Depois de
  trocar a forma, não deixe o cliente pagar o QR antigo.
- A venda guardada fica no perfil do navegador do caixa. Se ele for apagado, vale a
  janela **CARTÃO APROVADO SEM VENDA** da 1.0.52.

## Verificação

- `e2e/venda-aberta.spec.ts`, 8 testes novos: a cena do áudio (débito pago, segundo
  débito cancelado, troca para PIX, uma venda só com as duas formas), recarga e ida a
  Produtos, recarga com cartão na maquininha, queda da internet, desistência, recusa
  por estoque, PIX automático recarregado e divisão sem nada pago.
- Tela: **146** testes de navegador aprovados. Backend: **606** (9 de homologação fora da seleção).
- As respostas da Point e do PIX nesses testes são simuladas. Não testado: cobrança real.

- `frontend-tests/recibo-*`: 14 testes falham igual na 1.0.52. Estão desatualizados desde
  que `recibo.ts` importa `rotulos.ts`; o recibo é coberto por `e2e/cupom.spec.ts`.

## Instalação

Instalada no James em 25/12/2026, 15h48 no horário da loja, por cima da 1.0.52. `/health` 1.0.53,
login mantido, banco com integridade `ok`, zero erro no registro. Cópia do banco em
`dados\backups\manual-20261225-1547-antes-1.0.53`. Na 1.0.52 um débito real já tinha passado e virado
venda. Falta ver uma venda dividida real na 1.0.53.

O programa publicado passou nos 8 testes de `venda-aberta` e no roteiro com `--chromium`
(47 requisições, 0 respostas 5xx). O roteiro agora espera a porta ser solta ao reiniciar.

| Artefato | SHA-256 |
| --- | --- |
| `VendaFacilPDV-Setup-1.0.53.exe` | `30E2952DBEB9C5E50D37BC28F5D4774FEDE99AED7C98E83F8782A0E510226D37` |
| `VendaFacilPDV.exe` | `ABB53AF05ACEFB1C8A47755A64D384905092526A5DA1109358E6EE9CD65AC907` |
