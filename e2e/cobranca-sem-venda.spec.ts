import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// 25/12/2026, caixa do James: o cartão passou, a venda não foi registrada e todo
// cartão novo era recusado com "Há uma cobrança aprovada sem venda", sem saída.
const api = 'http://127.0.0.1:3121';
const fixture = { usuario: 'e2e-carrinho', nome: 'Teste descartável', senha: 'fixture-e2e-carrinho' };
let token: string;

test.beforeAll(async ({ request }) => {
  let login = await request.post(`${api}/api/auth/login`, { data: fixture });
  if (login.status() === 401) login = await request.post(`${api}/api/auth/registro`, { data: fixture });
  expect(login.status()).toBe(200);
  token = (await login.json()).token;
});

type Caixa = { cobrancas: { valor: number; forma: string }[]; liberadas: string[] };

/** PDV com um item no carrinho e um cartão antigo aprovado sem venda. */
async function abrirCaixa(page: Page, produto: { nome: string; preco: number },
  pendente: { valor: number; forma: string }): Promise<Caixa> {
  const criado = await page.request.post(`${api}/api/produtos`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { nome: produto.nome, preco_venda: produto.preco, estoque: 5 },
  });
  expect(criado.status()).toBe(201);
  const caixa: Caixa = { cobrancas: [], liberadas: [] };
  await page.route('**/api/maquininha/config', route => route.fulfill({
    json: { config: { habilitado: true, device_id: 'fixture' } },
  }));
  await page.route('**/api/pix/mp/status', route => route.fulfill({ json: { configurado: false } }));
  await page.route('**/api/maquininha/cobrancas-sem-venda/7/liberar', route => {
    caixa.liberadas.push('7');
    return route.fulfill({ json: { cobranca: { id: 7, status: 'conferida' } } });
  });
  await page.route('**/api/maquininha/cobranca', route => {
    const { valor, forma } = route.request().postDataJSON();
    if (!caixa.liberadas.length) {
      return route.fulfill({
        status: 409,
        json: {
          request_id: '91e683d6f4e4',
          detail: {
            codigo: 'cobranca_sem_venda',
            mensagem: 'Há uma cobrança aprovada sem venda. Conclua essa venda antes de cobrar de novo.',
            cobranca: {
              id: 7, ...pendente, criado_em: '2026-12-25T14:12:00+00:00', status: 'approved',
              pagamento: { payment_id: 'PAY-PERDIDO', tipo_integracao: '1', autorizacao: '123456' },
            },
          },
        },
      });
    }
    caixa.cobrancas.push({ valor, forma });
    return route.fulfill({ json: { payment_intent_id: 'ORD-NOVA', state: 'OPEN' } });
  });
  await page.route('**/api/maquininha/cobranca/ORD-NOVA', route => route.fulfill({
    json: { pago: true, state: 'FINISHED', payment_status: 'approved', payment_id: 'PAY-NOVO' },
  }));
  await page.goto('/login');
  await page.evaluate(t => localStorage.setItem('vf_token', t), token);
  const pronta = page.waitForResponse(r => r.url().endsWith('/api/maquininha/config'));
  await page.goto('/pdv');
  await pronta;
  await page.getByRole('button', { name: produto.nome, exact: false }).click();
  return caixa;
}

const finalizar = (page: Page) => page.getByRole('button', { name: /finalizar venda/i });
const pedidoCheckout = (page: Page) =>
  page.waitForRequest(r => r.url().endsWith('/api/vendas/checkout') && r.method() === 'POST');

test('mesmo valor: registra a venda com o cartão já aprovado, sem cobrar de novo', async ({ page }) => {
  // O cartão perdido foi no débito; a operadora marcou crédito agora. Vale o que passou.
  const caixa = await abrirCaixa(page, { nome: 'Produto cartão perdido', preco: 45.5 }, { valor: 45.5, forma: 'debito' });
  await page.getByRole('button', { name: 'Crédito', exact: true }).click();
  await finalizar(page).click();
  await expect(page.getByText('CARTÃO APROVADO SEM VENDA')).toBeVisible();
  await expect(page.getByText(/R\$\s45,50 no Débito em 25\/12/)).toBeVisible();

  const checkout = pedidoCheckout(page);
  await page.getByRole('button', { name: /é desta venda/i }).click();
  const corpo = (await checkout).postDataJSON();
  expect(corpo.forma_pagamento).toBe('debito');
  expect(corpo.pagamento.payment_id).toBe('PAY-PERDIDO');
  expect(corpo.pagamento.autorizacao).toBe('123456');
  await expect(page.getByText(/venda finalizada/i)).toBeVisible();
  expect(caixa).toEqual({ cobrancas: [], liberadas: [] });
});

test('valor diferente: libera o cartão antigo e cobra esta venda', async ({ page }) => {
  const caixa = await abrirCaixa(page, { nome: 'Produto cartão novo', preco: 19.9 }, { valor: 32, forma: 'credito' });
  await page.getByRole('button', { name: 'Débito', exact: true }).click();
  await finalizar(page).click();
  await expect(page.getByText(/R\$\s32,00 no Crédito/)).toBeVisible();
  await expect(page.getByRole('button', { name: /é desta venda/i })).toHaveCount(0);

  // Fechar não perde nada: o carrinho fica e o aviso volta na próxima tentativa.
  await page.getByRole('button', { name: 'Fechar', exact: true }).click();
  await finalizar(page).click();

  const checkout = pedidoCheckout(page);
  await page.getByRole('button', { name: /é de outra venda: cobrar R\$\s19,90/i }).click();
  const corpo = (await checkout).postDataJSON();
  expect(corpo.forma_pagamento).toBe('debito');
  expect(corpo.pagamento.payment_id).toBe('PAY-NOVO');
  await expect(page.getByText(/venda finalizada/i)).toBeVisible();
  expect(caixa).toEqual({ cobrancas: [{ valor: 19.9, forma: 'debito' }], liberadas: ['7'] });
});

test('mesmo valor de outro cliente: só cobra depois de confirmar', async ({ page }) => {
  const caixa = await abrirCaixa(page, { nome: 'Produto cartão igual', preco: 12 }, { valor: 12, forma: 'debito' });
  await page.getByRole('button', { name: 'Débito', exact: true }).click();
  await finalizar(page).click();
  const outra = page.getByRole('button', { name: /é de outra venda/i });

  page.once('dialog', d => { expect(d.message()).toContain('Cobrar o cliente de novo?'); void d.dismiss(); });
  await outra.click();
  await expect(outra).toBeVisible();
  expect(caixa).toEqual({ cobrancas: [], liberadas: [] });

  page.once('dialog', d => void d.accept());
  await outra.click();
  await expect(page.getByText(/venda finalizada/i)).toBeVisible();
  expect(caixa).toEqual({ cobrancas: [{ valor: 12, forma: 'debito' }], liberadas: ['7'] });
});

test('falha ao liberar mostra o motivo e deixa tentar de novo', async ({ page }) => {
  const caixa = await abrirCaixa(page, { nome: 'Produto cartão falha', preco: 8 }, { valor: 3, forma: 'debito' });
  let falhas = 0;
  await page.route('**/api/maquininha/cobrancas-sem-venda/7/liberar', route =>
    falhas++ ? route.fallback() : route.fulfill({ status: 500, json: { detail: 'Banco ocupado' } }));
  await page.getByRole('button', { name: 'Débito', exact: true }).click();
  await finalizar(page).click();
  const outra = page.getByRole('button', { name: /é de outra venda/i });
  await outra.click();
  await expect(page.getByText(/não deu para liberar o caixa\. banco ocupado/i)).toBeVisible();
  expect(caixa.cobrancas).toEqual([]);
  await outra.click();
  await expect(page.getByText(/venda finalizada/i)).toBeVisible();
  expect(caixa.cobrancas).toEqual([{ valor: 8, forma: 'debito' }]);
});

test('venda dividida: o cartão aprovado paga a parcela igual e a venda segue', async ({ page }) => {
  const caixa = await abrirCaixa(page, { nome: 'Produto cartão dividido', preco: 10 }, { valor: 6, forma: 'credito' });
  await page.getByRole('button', { name: 'Dividir', exact: true }).click();
  await page.getByLabel('Forma da parcela 1').selectOption('dinheiro');
  await page.getByLabel('Valor da parcela 1').fill('4');
  await page.getByLabel('Forma da parcela 2').selectOption('credito');
  await page.getByLabel('Valor da parcela 2').fill('6');
  await page.getByLabel('Dinheiro recebido').fill('4');
  await page.route('**/api/vendas/checkout', route => route.fulfill({
    status: 201, json: { venda: { id: 1, forma_pagamento: 'misto' }, itens: [] },
  }));
  const checkout = pedidoCheckout(page);
  await finalizar(page).click();
  await page.getByRole('button', { name: /é desta venda/i }).click();
  expect((await checkout).postDataJSON().pagamentos).toEqual([
    { forma: 'dinheiro', valor: 4 },
    { forma: 'credito', valor: 6, pagamento: { payment_id: 'PAY-PERDIDO', tipo_integracao: '1', autorizacao: '123456' } },
  ]);
  expect(caixa).toEqual({ cobrancas: [], liberadas: [] });
});

test('tela Maquininha lista os cartões aprovados sem venda', async ({ page }) => {
  await page.route('**/api/maquininha/cobrancas-sem-venda', route => route.fulfill({
    json: {
      cobrancas: [
        { id: 7, valor: 32, forma: 'credito', criado_em: '2026-12-25T14:12:00+00:00', status: 'approved', pagamento: { payment_id: 'a' } },
        { id: 6, valor: 5, forma: '', criado_em: '2026-12-24T14:12:00+00:00', status: 'conferida', pagamento: { payment_id: 'b' } },
      ],
    },
  }));
  await page.goto('/login');
  await page.evaluate(t => localStorage.setItem('vf_token', t), token);
  await page.goto('/maquininha');
  await expect(page.getByRole('heading', { name: 'Cartões aprovados sem venda' })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: /R\$\s32,00 Crédito/ })).toContainText('pergunta na próxima venda');
  await expect(page.getByRole('listitem').filter({ hasText: /R\$\s5,00/ })).toContainText('Liberada pelo caixa');
});
