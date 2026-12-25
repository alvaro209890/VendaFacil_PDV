# 📘 Manual completo — VendaFácil PDV

Guia de uso do sistema, dividido em duas partes:
- **Parte 1 — Lojista**: quem usa o PDV (.exe) no balcão.
- **Parte 2 — Administrador**: você, dono do sistema, que gerencia as lojas no Painel.

Sumário rápido:
- [1. Instalar e abrir](#1-instalar-e-abrir)
- [2. Primeiro acesso e login](#2-primeiro-acesso-e-login)
- [3. Vender (PDV)](#3-vender-pdv)
- [4. Formas de pagamento](#4-formas-de-pagamento)
- [5. Produtos e estoque](#5-produtos-e-estoque)
- [6. Importar XML (entrada de mercadoria)](#6-importar-xml-entrada-de-mercadoria)
- [7. Categorias e clientes](#7-categorias-e-clientes)
- [8. Fiado (contas a receber)](#8-fiado-contas-a-receber)
- [9. Caixa (abrir/fechar)](#9-caixa-abrirfechar)
- [10. Recibo na impressora térmica](#10-recibo-na-impressora-térmica)
- [11. Relatórios](#11-relatórios)
- [12. Nota fiscal (NFC-e e NF-e)](#12-nota-fiscal-nfc-e-e-nf-e)
- [13. Backup](#13-backup)
- [Parte 2 — Administrador (Painel)](#parte-2--administrador-painel)
- [FAQ / Problemas comuns](#faq--problemas-comuns)

---

# Parte 1 — Lojista (PDV)

### Vídeo: importar XML e conferir o estoque — 1.0.25

Na tela **Produtos**, clique **Como importar XML? Assista ao vídeo**, ou abra
**Manual**. O tutorial narrado e legendado tem cerca de 4min44 e funciona sem
internet. Use os botões abaixo do vídeo para ir direto a um assunto; também
pode pausar, abrir em tela cheia ou baixar para guardar.

### Acerto mensal e autorização de recebimentos — 1.0.45

Em **Contas a Receber**, filtre por cliente, mês, situação, forma recebida ou
pessoa que autorizou. Clique em **Acertar mês** ao lado do cliente e escolha o
mês da compra ou do lançamento.

- **Quitar mês** preenche o saldo em aberto do mês escolhido. **Acerto parcial**
  permite digitar o valor recebido e desconta das contas mais antigas daquele mês.
- Em **Como receber**, escolha dinheiro ou uma forma já recebida. Para enviar PIX,
  selecione **Gerar PIX com QR Code e copia e cola**, autorize com sua senha e
  compartilhe o código. Confira o crédito e autorize a baixa em seguida.
- Cada recebimento mostra, no histórico, o nome de quem usou a senha. Na Point,
  o sistema registra quem autorizou a cobrança, mesmo se ela for aprovada depois.
- Em **Senhas de recebimentos**, o titular define as duas pessoas e as credenciais.
  A senha do titular também abre Dashboard e Relatórios. A senha da segunda
  pessoa autoriza recebimentos.

### Painel do dono com senha própria — 1.0.43

O **Dashboard** e os **Relatórios** mostram faturamento, lucro e as últimas
vendas. A partir da 1.0.43 eles pedem a **senha do painel**, separada da senha
de entrada do PDV.

- O caixa não precisa dela: vender, produtos, clientes, caixa, fiscal e backup
  continuam iguais.
- Ao acertar, o painel fica liberado por **10 minutos**; o botão **Bloquear**
  encerra na hora, e fechar a janela do PDV também faz pedir de novo.
- Cinco tentativas erradas seguidas geram espera crescente (30 s, 1 min, 2 min…).
- A senha fica gravada só como hash no banco (`config_loja`), nunca em texto.
- Para trocar a senha, o suporte pede a senha atual e grava a nova.

### Dashboard e leitor USB — 1.0.20

Clique em **Alertas Estoque** para abrir os produtos ativos com estoque menor
ou igual ao mínimo, inclusive os zerados. Desmarque **Somente produtos em
alerta de estoque** para voltar à lista completa.

No PDV, o leitor USB em modo teclado digita no campo **Bipe o código de barras**
e envia Enter para adicionar ou abrir o cadastro. F4 retorna ao campo. Em sites,
selecione o campo que deve receber o código antes de bipar. Ler QR Code exige
suporte QR/2D no próprio aparelho; o PDV não acrescenta essa capacidade ao leitor.

### Caixa/carteira fechada e avulso — 1.0.15, revisto na 1.0.16

Em **Produtos**, escolha **Caixa e unidade** e informe a embalagem,
quantas unidades vêm dentro e os dois preços. Exemplo: **CARTEIRA**, **20**,
**R$ 20** a carteira e **R$ 2** o palheiro. Estoque e custo são por palheiro.
Não divida automaticamente o preço da carteira para definir o preço avulso.

No caixa, escolha o botão **CARTEIRA** ou **Unidade**. O código principal é da
carteira; o segundo código, se cadastrado, é do avulso. Uma carteira mais três
palheiros custa **R$ 26** e baixa **23 unidades**. Vinte avulsos custam **R$ 40**.
Com 15 palheiros, a carteira é recusada e os avulsos continuam disponíveis.

Em **+ Estoque**, escolha unidades ou embalagens: duas carteiras somam 40.
Alterar o fator com saldo não reconta o estoque. Os dois modos ficam separados
no carrinho, no histórico e no recibo. Produtos sem a opção mantêm a venda atual.

Ao importar XML, leia a conversão antes de confirmar. Para produto novo, escolha
**“Como você vende este produto?”** — *só por unidade* (comprei em caixa, vendo a
unidade), *caixa fechada e unidade* (dois preços) ou *só a embalagem fechada*.
Todo produto com estoque em UN responde **“Como a nota conta esta
compra?”** — *em unidades soltas* (600 UN de lata = 600 latas) ou *em caixa
fechada* (50 CX × 12 = 600 latas). Nota em UN, por padrão, entra 1 para 1.
**O número no nome não vira estoque**: `CX 00050 KAISER LT 350ML`, 600 UN a
R$ 2,74 + R$ 12,36 de outras despesas, entra **600 latas a R$ 2,7606** (custo
real) com venda sugerida R$ 3,59. A nota traz o código do pacote e o da lata; o
PDV guarda os dois. Guia completo, com a conta de preço e o caso real:
[Caixa e unidade](CAIXA_E_UNIDADE.md). O fiscal permanece em **homologação**.

## 1. Instalar e abrir
1. Receba o instalador **`VendaFacilPDV-Setup-1.0.26.exe`** e dê dois cliques.
2. Avance a instalação (cria atalho no Menu Iniciar e na Área de Trabalho).
3. Abra pelo atalho **VendaFácil PDV**. O sistema sobe e abre no navegador.

> Na 1ª vez o Windows pode mostrar um aviso azul (SmartScreen). Clique em
> **"Mais informações" → "Executar assim mesmo"** — é normal.

## 2. Primeiro acesso e login
- Se a loja usa **controle central** (licença), informe o **login e senha**
  fornecidos pelo seu fornecedor do sistema.
- Crie/efetue login do **operador** (e-mail e senha). Pronto, você está no PDV.

O sistema **funciona sem internet** (offline-first). Só pagamento em cartão e a
nota fiscal precisam de conexão.

## 3. Vender (PDV)

**Produto não cadastrado ou sem estoque (1.0.18):** ao bipar um código que não
existe, o caixa abre a janela **Produto não cadastrado** com o código já
preenchido (se digitou um nome, vem o nome): informe nome, preço de venda e a
quantidade em estoque (unidade, custo e NCM são opcionais) e clique **Cadastrar
e vender** — o produto é criado e já entra no carrinho. Produto cadastrado com
estoque zerado (ou menor que uma caixa, no caso de caixa + unidade) abre **Sem
estoque**: informe quantas chegaram e ele entra na venda; a entrada fica no
histórico do produto como "Entrada rápida no caixa". Produto sem preço pede o
preço antes de vender. **Esc** fecha sem mudar nada. Categoria, estoque mínimo,
dados fiscais completos e caixa + unidade continuam em **Produtos**.

**Centavos e produtos fracionados (revisão 10/11/2026):** o subtotal de cada item
é arredondado comercialmente (`ROUND_HALF_UP`) para duas casas, depois os itens
são somados. O desconto também é quantizado em centavos antes de ser subtraído.
Caixa, fiado e relatórios seguem a mesma conta; o preço unitário e a quantidade
podem conservar casas adicionais. No XML fiscal, o desconto é distribuído por
maiores restos, sem parcela negativa nem desconto maior que o item. O total da
nota deve coincidir com o da venda. Isso não substitui o aceite em homologação
com os dados e o certificado da própria loja.

**Gravação da venda:** estoque, itens, histórico e conta de fiado são gravados
juntos em uma única transação local. Falha em qualquer etapa desfaz todas essas
alterações. A emissão fiscal acontece depois dessa gravação: se a nota falhar,
a venda permanece registrada e o erro fiscal é apresentado para tratamento.
O aviso mostra o motivo devolvido pelo backend e orienta **não repetir a venda**:
o recebimento e o estoque já foram registrados. A tela só informa "Nota emitida"
com retorno `autorizada`; rejeição, pendência e contingência mostram o retorno
fiscal separado, sem afirmar autorização. Isso não substitui a consulta fiscal.

**Cancelamento comercial (API, F1.9):** o backend exige um motivo de 3–255
caracteres, registra data/motivo e devolve estoque e fiado numa transação. Duas
tentativas não devolvem o estoque duas vezes. Se o fiado já teve recebimento,
recusa: o recebimento precisa ser estornado antes (D8). Não confunda cancelamento
de venda com evento de cancelamento de nota fiscal. A reserva da nota é gravada
antes da transmissão: cancelar a venda durante a rede é recusado, e cancelar só
a nota não devolve estoque. Na tela de vendas, o botão **Cancelar venda (F9)** pede o
motivo antes de estornar. O histórico continua mostrando a venda cancelada, mas
ela sai do total do dia, do caixa, do dashboard e dos relatórios.

1. Na tela **PDV / Vender**, busque o produto por **nome** ou **código de
   barras** (pode usar leitor — bipou, entrou no carrinho).
2. Ajuste a **quantidade** com + / − no carrinho. O menos na última unidade
   remove a linha. Para retirar a linha inteira de uma vez, use **− Remover**,
   inclusive para produto cadastrado na hora. O foco volta ao leitor e o total
   é recalculado; o cadastro e o estoque permanecem até concluir a venda.

   Para várias unidades iguais, digite a quantidade e `*` antes do código
   (`6*7891234567890`) e bipe uma vez: o item entra com quantidade 6 e o
   total já sai multiplicado.
3. Informe **desconto** (opcional).
4. Escolha a **forma de pagamento**.
5. Clique em **FINALIZAR VENDA** (atalho **F2**). O estoque baixa automaticamente.

### Atalhos do caixa

| Tecla | Ação |
|---|---|
| Leitor + Enter na busca | Adiciona o código exato (ou primeiro resultado), limpa a busca |
| Shift sozinho | Abre o cartão de quantidade. Digite a quantidade, pressione Enter e bipe o produto. Esc cancela. |
| Quantidade antes do bipe | Digite `6*código` e bipe uma vez: entra com 6 unidades (só o `*` multiplica; nome com "12x350" continua busca por nome) |
| F2 | Finaliza pela mesma validação do botão; não atravessa pagamento em andamento |
| F3 | Foca e seleciona a quantidade do último item do carrinho |
| F4 | Volta à busca |
| F6 | Foca e seleciona o desconto |
| F7 | Foca a forma de pagamento atual; Tab navega e Enter seleciona |
| Enter no dinheiro recebido | Confirma a venda, exigindo valor suficiente |
| Enter na quantidade | Confirma e volta à busca, sem finalizar a venda |
| Esc | Fecha PIX ou solicita cancelamento da cobrança pendente, como o botão; não interrompe criação da cobrança/checkout |

Os atalhos de busca/quantidade/desconto/pagamento ficam suspensos enquanto o pagamento
está sendo carregado ou há janela de pagamento aberta. Não descartam o carrinho.
Depois de adicionar pelo botão, concluir uma venda ou fechar a janela de pagamento,
o foco volta ao campo do leitor; mudanças de estado comuns não roubam o foco.

**Decimais:** quantidade e desconto aceitam vírgula ou ponto e preservam a digitação
parcial (por exemplo, `0,`). Quantidade aceita até 3 casas e deve ser positiva e
não superar o estoque; desconto é não negativo com até 2 casas. Campo inválido
fica visível para correção e impede finalizar por botão ou F2; não se vende com
um valor anterior escondido. Limpar o desconto equivale a zero.

**Rascunho do carrinho:** os itens e quantidades ficam salvos neste navegador,
separados por usuário. F5 ou fechar/reabrir a aba recupera os itens; preços e
estoque são atualizados pelo cadastro ao carregar. Desconto, forma de pagamento e
dados fiscais precisam ser conferidos novamente. Finalizar com sucesso limpa o
rascunho. Para desistir antes de vender, use a lixeira **Cancelar venda** no topo
do carrinho e confirme: ela não registra venda nem baixa estoque. Se o navegador
não conseguir salvar, o PDV avisa para não recarregar. Não recarregue durante uma
cobrança na maquininha; o rascunho não é comprovante de pagamento.

## 4. Formas de pagamento
- **Dinheiro / Débito / Crédito**: registra direto.
- **PIX** — dois jeitos:
  - **QR na tela do PDV**: precisa cadastrar a **chave PIX** em **PIX** (menu).
  - **QR na maquininha**: se a maquininha (Mercado Pago Point) estiver ligada e
    online, o PIX é cobrado **na telinha do aparelho** (não precisa configurar
    chave; o Mercado Pago concilia). Depende da Point suportar PIX.
- **Cartão pela maquininha (Mercado Pago Point)**: se habilitada e com internet,
  o sistema **dispara a cobrança na maquininha** e aguarda a aprovação. Sem
  internet, registre como **cartão manual** (passa no aparelho e confirma).
  - Apareceu **CARTÃO APROVADO SEM VENDA**? Um cartão passou antes e a venda não
    foi registrada (a janela fechou, por exemplo). Se for do cliente que está no
    balcão, clique em **É desta venda: registrar sem cobrar**. Se for de outro,
    clique em **É de outra venda: cobrar**. Na dúvida, confira no app do Mercado
    Pago antes de passar o cartão. O que foi liberado fica listado em **Maquininha**.
- **Fiado**: escolha o cliente; gera uma conta a receber.

> O **comprovante** (recibo térmico) sai para **qualquer** forma de pagamento.
> Se a venda emitir **NFC-e**, o recibo já inclui o **bloco fiscal** (nº, chave,
> protocolo e QR de consulta) — ou seja, a nota também sai na térmica.

## 5. Produtos e estoque
Tela **Produtos**:
- **Buscar produto**: digite parte do nome ou bipe o código de barras (da caixa ou da unidade) para achar o item na lista.
- **+ Novo**: cadastre nome, preços (custo/venda), estoque, código de barras,
  unidade e (opcional) dados fiscais.
- **Editar / Desativar** cada produto.
- **+ Estoque**: dá entrada rápida (soma quantidade) num produto.
- **Ajustar**: corrige o estoque fora de venda/entrada. Três tipos:
  - **Perda** — baixa a quantidade (ex.: produto vencido).
  - **Quebra** — baixa a quantidade (ex.: avaria).
  - **Inventário** — você informa a **contagem real** da prateleira e o sistema
    acerta o estoque, lançando a diferença (sobra ou falta).
- **Histórico**: abre a lista de **todas as movimentações** do produto — entradas
  (manual/XML), saídas (venda) e ajustes (perda/quebra/inventário), com data,
  sinal +/− e observação.
- Estoque baixo aparece no **Dashboard** (alerta).

Detalhes: [`ESTOQUE_E_XML.md`](ESTOQUE_E_XML.md).

**Mudar preço ou formato (1.0.24):** clique **Editar** no produto. Escolha
**Somente unidade**, **Caixa e unidade** ou **Somente embalagem fechada**.
Para mudar apenas o preço, mantenha o formato e o estoque atuais. No modo com
dois preços, preencha o preço da caixa e o da unidade; não há terceiro preço.
O código que já vendia a unidade continua ligado à unidade.

Se trocar a unidade do estoque (CX ↔ UN), confira estoque e custo. Use
**Converter estoque e custo pela embalagem** ou informe a contagem real e marque
**Conferi o estoque e o custo na nova unidade**. Só grava ao salvar. Exemplo:
2 CX com 12, custo R$ 24 por CX → 24 UN a R$ 2. Se já há vendas do produto,
mantenha a unidade do estoque para preservar estornos; com base em UN pode
alternar entre **Somente unidade** e **Caixa e unidade** e mudar os preços.

## 6. Importar XML (entrada de mercadoria)
Quando o fornecedor entrega a mercadoria com a **NF-e (.xml)**:

1. Em **Produtos**, clique **📄 Importar XML** e escolha o arquivo.
2. A **prévia** mostra **um cartão por produto**, com a conta pronta:
   - **JÁ CADASTRADO** — o produto existe e a quantidade **soma** ao estoque.
   - **NOVO · será cadastrado** — você confere nome e define o preço de venda.
   - Embaixo do nome: o que a nota traz, já com desconto ou frete
     (ex.: *Nota: 5 UN × R$ 10,29 − desconto R$ 1,30 = R$ 8,99 por UN*).
   - Campos: **Na nota**, **Entra no estoque**, **Custo por unidade** e
     **Preço de venda**, com o **lucro %** ao lado.
   - **Margem dos novos** (topo): digite, por exemplo, 30 e clique
     **Aplicar aos novos** para dar o mesmo lucro a todos de uma vez.
   - Produto repetido na nota (mesmo código em duas linhas) aparece **uma vez
     só**, com as quantidades somadas e o custo médio.
3. Primeiro responda **Como a nota conta esta compra?**, inclusive nas reposições:
   - **Em unidades soltas**: 54 UN de bebida láctea entram como **54 unidades**,
     mesmo entregues dentro de caixas. Não multiplique de novo.
   - **Em embalagem fechada**: se cada item da nota é uma caixa/carteira,
     informe quantas unidades vêm dentro. 2 carteiras a R$ 10 com 20 palheiros
     entram como **40 unidades a R$ 0,50**. A nota pode escrever UN neste caso;
     confira se o preço é de uma unidade ou da embalagem inteira.
   Produto que vem em **caixa, fardo ou pacote** fica **destacado em amarelo**.
   Produto simples já vem como *Só por unidade*; se você também vende a caixa,
   clique **“Vende em caixa também? Trocar”**. A pergunta é **“Como vende?”**:
   - **Só por unidade** *(o mais comum)* — você compra em caixa, mas no caixa
     vende a unidade. A quantidade só multiplica e o custo só divide quando
     você escolhe que a nota conta **embalagens fechadas**.
   - **Caixa fechada e unidade** — vende a caixa inteira **e** a unidade avulsa,
     com preços diferentes. Informe a embalagem, as unidades dentro e os
     **dois preços**. A contagem da nota é uma decisão separada.
   - **Só a embalagem fechada** — o produto só é vendido em caixa/fardo.
4. Confira **Entra no estoque** e o **custo por unidade** de cada cartão.
   Desmarque o que não quiser importar. O rodapé mostra o **custo total**.
5. Clique **Confirmar importação**. A mesma nota não entra duas vezes.

Na reposição, **preços e formato de venda são mantidos**. Para alterá-los,
cancele a prévia, use **Produtos → Editar**, salve e reabra o XML.

**Caixa ou unidade? Como conferir pelo preço**
Se a nota traz **R$ 40,00 por CX**, é preço de caixa fechada. Se traz
**R$ 3,33**, é preço de uma unidade. O número que aparece no nome
(`CX 00050 …`) **não** altera a quantidade sozinho — quando o sistema desconfia,
ele avisa em amarelo: *“Esta nota tem cara de caixa fechada”*.

**Unidade estranha na nota** (`UN1`, `UND`, `PC`): o sistema lê como **UN** e
mostra o aviso. Nada de produto nascendo com unidade `UN1`.

Detalhes: [`ESTOQUE_E_XML.md`](ESTOQUE_E_XML.md).

## 7. Categorias e clientes
- **Categorias**: organize os produtos (com cores).
- **Clientes**: cadastro para venda fiada e histórico. Cliente com fiado aberto
  não pode ser ocultado pela exclusão (409); primeiro confira a dívida.
- **Extrato**: cada cliente tem o botão **Extrato**, com o histórico de compras
  (o que comprou, que dia e quanto) e exportação em PDF/CSV — ver a seção 8.

## 8. Fiado (contas a receber)
- Venda no **fiado** gera uma conta a receber para o cliente.
- Em **Contas a Receber**, registre **pagamentos** (total ou parcial) e acompanhe
  o que está pendente/vencido. A tela mostra o histórico de pagamentos. Excedente
  é recusado, não vira crédito: informe no máximo o pendente. Recebimento em
  dinheiro entra na gaveta da sessão aberta. Conta cancelada não recebe baixa.
- Na versão **1.0.19**, **Receber** permite escolher Dinheiro, PIX, Débito ou Crédito.
  Cartão pode ser enviado à Point configurada e só baixa após aprovação. Em outra
  maquininha, confirme a aprovação antes de registrar manualmente.
- **PIX copia e cola:** gere o código, copie para enviar ao cliente e clique em
  **Fechar e continuar vendendo**. O código fica salvo em **Ver PIX de R$ …**;
  não ocupa a Point nem exige deixar a janela aberta. Quando o pagamento chegar,
  confira o crédito na conta da loja e confirme o recebimento no PIX salvo.
  Gerar ou enviar o código não quita a dívida. **PIX na Point** é uma opção separada.
- **Extrato do cliente (1.0.39):** em **Contas a Receber**, o botão **Extrato** (ao lado
  do nome) e o atalho **Ver o que foi comprado** abrem o histórico completo do cliente:
  cada compra com data/hora, forma de pagamento, itens, quantidade, preço e situação do
  fiado. Filtre por **Hoje**, **7 dias**, **30 dias**, **Tudo** ou por duas datas, e baixe
  em **PDF** (A4, com o cabeçalho da loja) ou **CSV** (abre no Excel/LibreOffice, uma
  linha por item). O mesmo extrato sai pelo botão **Extrato** na tela **Clientes**.
  O PDF é gerado no próprio navegador: não depende de internet, impressora nem
  programa externo; o arquivo vai para a pasta **Downloads** do PC.

## 9. Caixa (abrir/fechar)
Tela **Caixa**:
1. **Abrir caixa** com o fundo de troco inicial.
2. Durante o dia, use **Suprimento** (reforço) e **Sangria** (retirada).
3. Veja o **dinheiro esperado na gaveta** e as vendas por forma de pagamento.
4. **Fechar caixa**: conte o dinheiro e informe — o sistema mostra a **diferença**
   (sobra/falta).

Detalhes: [`CAIXA.md`](CAIXA.md).

## 10. Recibo na impressora térmica
- No PDV, escolha a largura do rolo (**80mm** ou **58mm**).
- Marque **"Imprimir recibo ao finalizar"** para imprimir automático, ou use o
  botão **🖨️ Imprimir recibo** após a venda.
- A impressora térmica precisa estar **instalada no Windows** (driver do fabricante).

Detalhes: [`RECIBO.md`](RECIBO.md).

## 11. Relatórios
Tela **Relatórios**: escolha o período (atalhos: hoje / 7 / 30 dias / mês) e veja
**faturamento, nº de vendas, ticket médio, lucro estimado**, vendas **por forma de
pagamento**, **produtos mais vendidos** e **vendas por dia**.

Na aba **Fiscal (Simples)** o sistema separa a receita do período para ajudar o
contador no PGDAS-D:
- **ICMS já recolhido por ST**: produtos cadastrados com **CSOSN 500**.
- **PIS/COFINS monofásico, ST ou alíquota zero**: produtos cadastrados com
  **CST 04, 05 ou 06** em PIS e/ou COFINS.
- **Tributada integral**: produtos sem essas marcações.

Essa segregação usa o cadastro fiscal atual de cada produto. Antes de fechar o
mês, confira com o contador se NCM, CFOP, CSOSN, CST PIS e CST COFINS estão
corretos para cada mercadoria.

## 12. Nota fiscal (NFC-e e NF-e)
Opcional. O sistema emite **NFC-e (modelo 65)** — o cupom fiscal do consumidor — e
**NF-e (modelo 55)** — a nota para outra empresa/cliente identificado. O fluxo
padrão é **direto com a SEFAZ-MT** (sem intermediário); o gateway Focus NFe segue
disponível apenas como legado.

### O que o lojista precisa (uma vez)
1. **Certificado A1** da loja (arquivo `.pfx`/`.p12` + senha).
2. **CSC e ID do CSC** gerados no portal da **SEFAZ-MT**.
3. **Credenciamento** de NFC-e/NF-e na SEFAZ-MT (gratuito, online) e **Inscrição
   Estadual** ativa.

### Configurar (tela Fiscal)
1. Ligue **"Emissão fiscal habilitada"**.
2. Preencha **Emitente** (CNPJ, IE, regime) e **Endereço**.
3. Em **SEFAZ-MT & Ambiente**: deixe o provedor em **SEFAZ-MT direto**, carregue o
   **certificado A1** + senha e informe **CSC** e **ID do CSC**.
4. Comece em **Homologação** (teste, sem valor fiscal). Só mude para **Produção**
   depois de autorizar uma nota de teste com sucesso.
5. *(Avançado, opcional)* **Responsável Técnico** — **Mato Grosso não exige**;
   deixe desligado. Veja [`RESPONSAVEL_TECNICO.md`](RESPONSAVEL_TECNICO.md).

### Produto com cadastro incompleto (por que a nota não sai)
A SEFAZ valida **cada item** e rejeita a nota inteira quando um item está com o cadastro fiscal
errado — inclusive os itens bons daquela venda. Para isso não acontecer:

- o **CFOP da NFC-e é derivado do CSOSN** na emissão (CSOSN 500 → 5405; os demais → 5102). Um
  catálogo importado com 5401/5403, ou com 5405 num produto de CSOSN 102, não derruba mais a nota;
- o que **não** se deriva é o **NCM**: sem ele a SEFAZ rejeita (rejeição 778) e não existe
  substituto legal. A tela **Fiscal** mostra a seção **Cadastro fiscal pendente**, com os produtos
  que impedem a emissão (os mais vendidos primeiro) e a sugestão de NCM de um produto parecido;
- **Aplicar sugestões** grava as sugestões de uma vez; o que não tiver sugestão recebe o NCM no
  campo ao lado. A sugestão é um atalho, não uma imposição: confirme com o contador.

### Emitir e acompanhar
- No **PDV**, marque **"Emitir NFC-e (Cupom Fiscal)"** ao finalizar (pode informar o CPF do
  consumidor). A NFC-e autorizada já imprime no recibo térmico, com QR de consulta.
- Em **Vendas**, abra uma venda para **emitir** a nota, **consultar status**
  (ícone de atualizar) ou **Cancelar NFC-e** (justificativa com 15+ caracteres,
  até 30 minutos após a autorização). Uma venda com nota autorizada só pode ser
  cancelada (**Cancelar venda (F9)**) depois de cancelar a nota. A NF-e (modelo 55) exige um cliente com
  endereço/documento completos.

> Notas que ficarem em **"processando"** são reconsultadas automaticamente em
> segundo plano até a SEFAZ dar o resultado.

### Pagamento em cartão/PIX e a nota (MT)
Em Mato Grosso, a NFC-e de **cartão/PIX** precisa levar os dados da transação
(vínculo do pagamento — Portaria 262/2023). Quando a cobrança é feita pela
**maquininha Mercado Pago**, o sistema preenche isso sozinho; você só informa
**uma vez** o **CNPJ da credenciadora** em **Maquininha → Vínculo fiscal**.
Detalhes e quem é obrigado: [`VINCULO_PAGAMENTO_MT.md`](VINCULO_PAGAMENTO_MT.md).

### Entregar os XMLs ao contador
O sistema **guarda o XML** de cada nota. Para o contador: em **Relatórios →
Fiscal (Simples)**, escolha o período e clique **"Exportar XMLs do período
(ZIP)"**; para uma nota só, **Vendas → abrir → "Baixar XML"**. O contador é quem
**apura e declara** (a loja só emite). Veja [`CONTADOR.md`](CONTADOR.md).

## 13. Backup
Tela **Backup**:
- **Baixar backup agora**: salva um arquivo `.db` — guarde fora do PC (pen
  drive/nuvem).
- **Restaurar**: volta a um backup (substitui os dados atuais; salva o estado
  atual antes).
- Backups **automáticos** diários ficam na máquina.

Detalhes: [`BACKUP.md`](BACKUP.md).

---

# Parte 2 — Administrador (Painel)

O **Painel** (web) é onde você gerencia as lojas, licenças e o financeiro do seu
negócio. Acesse pela URL do seu painel (Vercel/Render).

## Primeiro acesso
No 1º acesso, crie o **admin master** (seu e-mail e senha). Depois é só logar.

## Gerenciar lojas
- **+ Nova loja**: crie a conta (nome, login, senha, plano, validade da licença).
- **Editar**: muda dados, validade e senha da loja.
- **Bloquear / Ativar**: liga/desliga o acesso da loja na hora.
- **Excluir**: remove a loja e as vendas sincronizadas dela (irreversível).

## Licença e cobrança (manual)
Você cobra a mensalidade por fora (PIX/boleto) e controla o acesso pela validade
e pelo bloqueio. Fluxo sugerido em [`COBRANCA_MANUAL.md`](COBRANCA_MANUAL.md).

## Financeiro
Botão **💰 Financeiro**: defina o **preço por loja**, cadastre **custos** (fixos e
por loja) e veja **receita, custo, lucro e ponto de equilíbrio**. Detalhes em
[`CUSTOS.md`](CUSTOS.md).

## Segurança
- **Trocar senha**: botão no painel (peça a senha atual).
- O login tem **proteção contra força-bruta** (bloqueia após várias tentativas).

## Conectar os PDVs ao painel
Cada `.exe` aponta para o painel pela variável `VENDAFACIL_PAINEL_URL`
(definida ao gerar o executável). Modo local só quando `VENDAFACIL_PAINEL_URL` estiver definida como vazia ou quando `PAINEL_URL` em `backend/painel_config.py` estiver vazio no build. O valor versionado hoje aponta para `https://vendafacil-painel.onrender.com`, então o `.exe` padrão **exige o painel** (licença).

---

# FAQ / Problemas comuns

**O Windows diz "editor desconhecido" ao abrir.**
Normal (o app não é assinado). Clique em "Mais informações → Executar assim mesmo".

**Funciona sem internet?**
Sim. Vendas, estoque, caixa, recibo e backup são locais. Só **cartão pela
maquininha** e **NFC-e** precisam de internet.

**A maquininha não cobra.**
Verifique internet, se a Point está ligada e em **modo PDV/Integração**, e se o
Access Token/Device ID estão certos na tela **Maquininha**. Sem internet, use
**cartão manual**.

**Perdi/zerei o computador.**
Restaure pelo menu **Backup** com o `.db` que você baixou. Por isso, baixe
backups regularmente e guarde fora do PC.

**Esqueci a senha do admin do Painel.**
Hoje não há "esqueci a senha" por e-mail. Estando logado, use **Trocar senha**.
Se ficou totalmente sem acesso, é preciso redefinir direto no banco (Supabase) —
fale com o suporte técnico.

**A nota fiscal não autoriza / fica "rejeitada".**
Confira na tela **Fiscal**: certificado A1 e senha corretos, CSC/ID do CSC
preenchidos, CNPJ/IE regulares e credenciados na SEFAZ-MT. A mensagem de rejeição
da SEFAZ aparece na venda (em **Vendas**) e indica o motivo. Teste sempre em
**Homologação** antes de **Produção**.

**Preciso de certificado A1 para usar o sistema?**
Só para **emitir nota fiscal**. Vender, controlar estoque, caixa e recibo
funcionam sem nada disso. O A1 é da **loja** (cada CNPJ tem o seu).

**O painel no Vercel não conecta na API.**
Confira se o backend (Render) está no ar (`/health`) e se a URL da API está certa
(arquivo `config.js` ou botão "Configurar URL da API").

**As vendas no cartão não somem do dinheiro do caixa.**
Correto: o caixa controla só o **dinheiro**. Cartão/PIX aparecem no resumo, mas
não entram no esperado em espécie.
