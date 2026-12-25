# 🛒 VendaFácil PDV

Sistema de **Ponto de Venda (PDV)** para mercadinhos e pequenos comércios,
distribuído como **executável único (.exe)** com controle central de licenças.

**1.0.53 — venda dividida não se perde mais.** Com uma parte já paga, a outra pode trocar de forma
(débito para PIX, por exemplo), e a venda paga sobrevive a recarregar a tela, fechar a janela ou
cair a internet. [Atualização e situação da instalação](docs/ATUALIZACAO_1.0.53.md).

**1.0.52 — cartão não trava mais o caixa.** Cartão aprovado que ficou sem venda agora se resolve
na própria tela (usar nesta venda ou liberar), e a carência da licença passou para 60 dias.
[Atualização e situação da instalação](docs/ATUALIZACAO_1.0.52.md).

**1.0.51 instalada no James (12/12/2026):** nota em KG (ex.: FRICO) não trava mais a importação
ao escolher "caixa fechada e unidade" — a tela troca a embalagem pré-preenchida de KG, e o erro
do servidor agora nomeia o item e o campo. [Atualização e hashes](docs/ATUALIZACAO_1.0.51.md).

**1.0.48 — defeitos do caixa corrigidos.** Venda com NFC-e não segura mais o servidor, o fiscal
manual idem, o launcher não abre segunda janela e o instalador troca o executável sem depender
de ninguém fechar o app. [Atualização e hashes](docs/ATUALIZACAO_1.0.48.md).

**1.0.47 — caixa rápido no bipe e na busca.** A grade não é mais redesenhada a cada
tecla, o bipe não filtra a lista e o PIX do Mercado Pago não segura o servidor.
[Atualização, medição e hashes](docs/ATUALIZACAO_1.0.47.md).

**1.0.46 — quantidade antes do bipe com Shift.** Na venda, pressione Shift, digite a
quantidade, confirme com Enter e bipe o produto. [Atalhos do caixa](docs/MANUAL.md#atalhos-do-caixa).

**1.0.45 instalada no James (29/11/2026).** Acerto de fiado por mês, PIX com QR,
filtros e recebimentos com autorização registrada. [Atualização e validação](docs/ATUALIZACAO_1.0.45.md).

**1.0.44 instalada no James (29/11/2026):** senha do dono para Dashboard e Relatórios e
acerto total ou parcial do fiado por cliente. [Atualização e validação](docs/ATUALIZACAO_1.0.44.md).

**1.0.40 instalada no James (25/11/2026):** venda com item bom e item ruim não perde mais a
NFC-e — o CFOP é derivado do CSOSN na emissão e as pendências de NCM aparecem na tela
Fiscal. [Atualização, hashes e validação](docs/ATUALIZACAO_1.0.40.md).

**1.0.39 instalada no James (25/11/2026):** extrato de compras por cliente — o que
comprou, que dia e quanto — na tela, com filtro de período e exportação em **PDF** e
**CSV**. [Atualização, hashes e validação](docs/ATUALIZACAO_1.0.39.md).

**1.0.38 instalada no James (22/11/2026):** o rodapé do carrinho deixou de mostrar o bloco
**VENDAS HOJE** (total e quantidade do dia). A página Dashboard continua com o indicador.
[Atualização, hashes e validação](docs/ATUALIZACAO_1.0.38.md).

**1.0.26 instalada no James (15/11/2026):** revisão visual do front. Dinheiro
em pt-BR (`R$ 1.234,56`) em todas as telas, busca na lista de produtos, tabela de
produtos legível, categoria no card do PDV, venda cancelada marcada e preço
sugerido que acompanha o custo na importação de XML.
[Defeitos corrigidos e provas](docs/ATUALIZACAO_1.0.26.md).

**1.0.23 (14/11/2026):** a prévia da importação de XML virou
uma lista de **cartões** (um por produto, com quantidade, custo, preço de venda e
lucro %), com margem para todos os novos e linhas repetidas da nota juntadas.
[O que mudou e provas](docs/ATUALIZACAO_1.0.23.md).

**1.0.22 (14/11/2026):** a importação de XML agora pergunta
**como o produto é vendido** (*só por unidade*, *caixa fechada e unidade* ou
*só a embalagem fechada*), avisa quando a nota tem cara de caixa e normaliza
`UN1`/`UND`/`PC` para **UN**. Nota em UN continua entrando 1 para 1.
[Atualização, hashes e validação](docs/ATUALIZACAO_1.0.22.md).
[Aceite da loja e bloqueios de Point/fiscal](docs/ACEITE_JAMES_1.0.19.md).

> 📚 **Índice da documentação:** [`docs/README.md`](docs/README.md)
> 📘 **Manual completo (lojista + admin):** [`docs/MANUAL.md`](docs/MANUAL.md)
> 📦 **Deploy e produção:** [`docs/DEPLOY_E_PRODUCAO.md`](docs/DEPLOY_E_PRODUCAO.md)
> · **Gerar o .exe no Windows:** [`docs/BUILD_WINDOWS.md`](docs/BUILD_WINDOWS.md)
> · **Instalar no PC Windows:** [`docs/INSTALACAO_WINDOWS.md`](docs/INSTALACAO_WINDOWS.md)
> · **Roteiro de teste no Windows:** [`docs/TESTE_WINDOWS.md`](docs/TESTE_WINDOWS.md)
> · **Instruções p/ agente de build:** [`CLAUDE.md`](CLAUDE.md)
> · **Licença offline-first:** [`docs/LICENCA.md`](docs/LICENCA.md)
> · **Cobrança/bloqueio manual:** [`docs/COBRANCA_MANUAL.md`](docs/COBRANCA_MANUAL.md)
> · **Custos & financeiro:** [`docs/CUSTOS.md`](docs/CUSTOS.md)
> · **Estoque & importação de XML:** [`docs/ESTOQUE_E_XML.md`](docs/ESTOQUE_E_XML.md)
> · **Fechamento de caixa:** [`docs/CAIXA.md`](docs/CAIXA.md)
> · **Backup local:** [`docs/BACKUP.md`](docs/BACKUP.md)
> · **Recibo (impressora térmica):** [`docs/RECIBO.md`](docs/RECIBO.md)
> · **Testes automatizados:** [`docs/TESTES.md`](docs/TESTES.md)
> · **Jurídico (Termos/Privacidade/LGPD):** [`docs/legal/`](docs/legal/)
> · **O que falta para comercializar:** [`docs/CHECKLIST_COMERCIALIZACAO.md`](docs/CHECKLIST_COMERCIALIZACAO.md)

## 🧩 Como o sistema é montado

São **dois componentes**:

1. **PDV (.exe)** — roda na máquina do caixa, **offline-first**. Tem o backend
   (FastAPI) e o frontend (React) embutidos e o banco local (SQLite). Vende mesmo
   sem internet. Veja [`docs/EMPACOTAMENTO_EXE.md`](docs/EMPACOTAMENTO_EXE.md).
2. **Painel SaaS** — roda na sua **VPS Linux** com domínio próprio. É onde **você**
   cria/bloqueia as contas (login+senha) de cada loja, define validade da licença
   e acompanha as vendas sincronizadas. Veja [`deploy/painel-vps/README.md`](deploy/painel-vps/README.md).

```
┌───────────────────────┐        valida licença / envia vendas
│   PDV .exe (loja A)    │ ───────────────────────────────────┐
│  FastAPI + SQLite +    │                                     │
│  React  (offline-first)│ <─── ativa/bloqueia, validade ──┐   ▼
└───────────────────────┘                                 │  ┌──────────────────────┐
┌───────────────────────┐                                 └──│   Painel SaaS (VPS)   │
│   PDV .exe (loja B)    │ ───────────────────────────────────│  você gerencia tudo   │
└───────────────────────┘                                    └──────────────────────┘
```

**Licença offline-first:** o PDV valida a conta no painel quando há internet e
guarda o resultado; sem conexão, continua vendendo por um período de carência
(padrão 60 dias). Se você bloquear a conta no painel, na próxima revalidação
online o PDV trava. Sem `VENDAFACIL_PAINEL_URL` configurado, o PDV roda em
**modo local** (sem controle central).

---

## ✨ Funcionalidades

### 🔐 Autenticação Local
- Login / Registro com e-mail e senha
- Senhas com hash PBKDF2-HMAC-SHA256 (200k iterações)
- Tokens JWT HS256 com 30 dias de validade
- Recuperação de senha via token

### 🛒 PDV / Ponto de Venda
- Busca de produtos por nome ou código de barras
- Carrinho de compras com ajuste de quantidade
- Cálculo automático de subtotal, desconto e total
- 4 formas de pagamento: Dinheiro, PIX, Débito, Crédito
- 💳 Cobrança no cartão pela **maquininha Mercado Pago (Point)** — veja
  [`docs/MAQUININHA_MERCADOPAGO.md`](docs/MAQUININHA_MERCADOPAGO.md)
- Baixa automática de estoque ao finalizar venda
- Validação de estoque insuficiente

### 📦 Gestão de Produtos
- Cadastro completo: nome, preço custo/venda, estoque, código de barras, unidade
- Edição inline
- Soft delete (desativar)
- Alerta visual de estoque baixo
- **Entrada manual de estoque** ("+ Estoque") e **histórico de movimentações**
- **Importação de XML de NF-e** (entrada de mercadoria do fornecedor): casa por
  código de barras, repõe estoque e cadastra produtos novos — veja
  [`docs/ESTOQUE_E_XML.md`](docs/ESTOQUE_E_XML.md)

### 📊 Dashboard
- Métricas em tempo real: produtos ativos, vendas do dia, total em vendas
- Alertas de estoque baixo
- Últimas vendas realizadas
- Produtos com estoque crítico

### 🧾 Histórico de Vendas
- Lista paginada de todas as vendas
- Detalhamento com itens, forma de pagamento, descontos
- Total do dia

### 📈 Relatórios e Caixa
- Relatórios por período: faturamento, ticket médio, lucro estimado, vendas por
  forma de pagamento e produtos mais vendidos — veja [`docs/RELATORIOS`](docs/MANUAL.md#11-relatórios)
- Fechamento de caixa: abertura, sangria/suprimento e conferência da gaveta

---

## 🏗️ Arquitetura

```
vendafacil-pdv/
├── backend/                  # API Python (FastAPI + SQLite)
│   ├── main.py              # App principal + dashboard endpoint
│   ├── auth.py              # Autenticação (JWT, hash senhas)
│   ├── database.py          # SQLite (users, produtos, vendas, itens_venda)
│   ├── produtos.py          # CRUD de produtos
│   ├── vendas.py            # Checkout + histórico
│   └── requirements.txt     # fastapi, uvicorn
├── src/                     # Frontend React + TypeScript
│   ├── lib/api.ts          # Cliente HTTP (fetch-based)
│   ├── store/authStore.ts  # Zustand (auth state)
│   ├── components/
│   │   └── PrivateRoute.tsx
│   └── pages/
│       ├── Login.tsx       # Login / Registro
│       ├── Dashboard.tsx   # Métricas e alertas
│       ├── PDV.tsx         # Tela de venda
│       ├── Produtos.tsx    # Gestão de produtos
│       └── Vendas.tsx      # Histórico
├── deploy/
│   └── vendafacil-backend.service  # systemd unit
└── package.json
```

---

## 🚀 Rodando

### Pré-requisitos
- Python 3.10+
- Node.js 20+
- Linux (systemd)

### Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 3020
```

### Frontend

```bash
cp .env.example .env
# Edite .env com a URL da API
npm install
npm run dev        # dev → http://localhost:5173
npm run build      # produção → dist/
```

### Produção (systemd + Cloudflare Tunnel)

```bash
# Backend
sudo cp deploy/vendafacil-backend.service /etc/systemd/system/
sudo systemctl enable --now vendafacil-backend

# Frontend (servir com qualquer servidor HTTP)
# Ex: nginx, caddy, ou Vercel
```

---

## 🔌 API Endpoints

### Auth
| Método | Rota | Descrição |
|--------|------|-----------|
| POST | `/api/auth/registro` | Criar conta |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Perfil do usuário |

### Produtos
| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/produtos` | Listar produtos |
| GET | `/api/produtos/:id` | Detalhes do produto |
| POST | `/api/produtos` | Criar produto |
| PUT | `/api/produtos/:id` | Atualizar produto |
| DELETE | `/api/produtos/:id` | Desativar (soft delete) |

### Vendas
| Método | Rota | Descrição |
|--------|------|-----------|
| POST | `/api/vendas/checkout` | Finalizar venda |
| GET | `/api/vendas` | Listar vendas |
| GET | `/api/vendas/:id` | Detalhes da venda |

### Dashboard
| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/dashboard` | Métricas gerais |

---

## 🗄️ Banco de Dados

SQLite armazenado em `Banco_de_dados/VendaFacil_PDV/vendafacil.db`

### Tabelas
- **users** — id, email, nome, senha_hash, criado_em, ultimo_login
- **produtos** — id, user_id, nome, preco_custo, preco_venda, estoque, estoque_minimo, codigo_barras, unidade, ativo
- **vendas** — id, user_id, total, desconto, forma_pagamento, status, observacao, criado_em
- **itens_venda** — id, venda_id, produto_id, nome_produto, quantidade, preco_unitario, subtotal

---

## 🎨 Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7, Zustand
- **Backend:** Python FastAPI, SQLite, uvicorn
- **Segurança:** PBKDF2-HMAC-SHA256, JWT HS256, CORS configurado
- **Deploy:** systemd + Cloudflare Tunnel (backend), Vercel/estático (frontend)

---

## 📝 Licença

Projeto privado — uso interno.
