import { expect, test } from '@playwright/test';
import type { Page, Route } from '@playwright/test';

// 25/12/2026, caixa do James (áudio): dois clientes dividiram no débito. O primeiro
// pagou; o segundo quis trocar para PIX, a tela não deixou e a parte paga se perdeu.
const api = 'http://127.0.0.1:3121';
const fixture = { usuario: 'e2e-carrinho', nome: 'Teste descartável', senha: 'fixture-e2e-carrinho' };
let token: string;

test.beforeAll(async ({ request }) => {
  let login = await request.post(`${api}/api/auth/login`, { data: fixture });
  if (login.status() === 401) login = await request.post(`${api}/api/auth/registro`, { data: fixture });
  expect(login.status()).toBe(200);
  token = (await login.json()).token;
});

type Point = { valor: number; forma: string; venda_uuid: string; pagamentos_anteriores?: string[] };
type Caixa = {
  point: Point[]; pix: { valor: number }[]; vendas: Record<string, unknown>[]; liberadas: string[];
  /** Estado de cada order, na ordem de criação: a consulta devolve o atual. */
  estado: Record<string, string>; semRede: boolean; pixPago: boolean;
  checkout?: (route: Route) => Promise<void> | void;
};

async function abrirCaixa(page: Page, nome: string, preco: number, pixPronto = true): Promise<Caixa> {
  const criado = await page.request.post(`${api}/api/produtos`, {
    headers: { Authorization: `Bearer ${token}` }, data: { nome, preco_venda: preco, estoque: 5 },
  });
  expect(criado.status()).toBe(201);
  const c: Caixa = { point: [], pix: [], vendas: [], liberadas: [], estado: {}, semRede: false, pixPago: true };
  await page.route('**/api/maquininha/config', r => r.fulfill({ json: { config: { habilitado: true, device_id: 'fixture' } } }));
  await page.route('**/api/pix/mp/status', r => r.fulfill({ json: { configurado: pixPronto } }));
  await page.route('**/api/maquininha/cobranca', r => {
    c.point.push(r.request().postDataJSON());
    const id = `ORD-${c.point.length}`;
    c.estado[id] ??= 'ON_TERMINAL';
    return r.fulfill({ json: { payment_intent_id: id, state: 'OPEN' } });
  });
  await page.route('**/api/maquininha/cobranca/*', r => {
    const id = r.request().url().split('/').pop()!;
    if (c.semRede) return r.fulfill({ status: 503, json: { detail: 'Sem conexão com o Mercado Pago.' } });
    if (r.request().method() === 'DELETE') {
      c.estado[id] = 'CANCELED';
      return r.fulfill({ json: { cancelado: true } });
    }
    const pago = c.estado[id] === 'FINISHED';
    return r.fulfill({ json: { pago, state: c.estado[id], payment_status: pago ? 'approved' : 'created', payment_id: `PAY-${id}` } });
  });
  await page.route('**/api/pix/mp/cobranca', r => {
    c.pix.push(r.request().postDataJSON());
    return r.fulfill({ json: { id: 'PIX-1', valor: c.pix.at(-1)!.valor, aprovado: false, encerrado: false } });
  });
  await page.route('**/api/pix/mp/cobranca/PIX-1', r => r.fulfill({ json: { id: 'PIX-1', aprovado: c.pixPago, encerrado: false } }));
  await page.route('**/api/maquininha/cobrancas-sem-venda', r => r.fulfill({ json: { cobrancas: [
    { id: 7, valor: 40, forma: 'debito', criado_em: '2026-12-25T14:26:00+00:00', status: 'approved', pagamento: { payment_id: 'PAY-ORD-1' } },
    { id: 6, valor: 9, forma: 'debito', criado_em: '2026-12-25T14:26:00+00:00', status: 'approved', pagamento: { payment_id: 'PAY-OUTRO' } },
  ] } }));
  await page.route('**/api/maquininha/cobrancas-sem-venda/*/liberar', r => {
    c.liberadas.push(r.request().url().split('/').at(-2)!);
    return r.fulfill({ json: { cobranca: { id: 7, status: 'conferida' } } });
  });
  await page.route('**/api/vendas/checkout', r => {
    c.vendas.push(r.request().postDataJSON());
    if (c.checkout) return c.checkout(r);
    return r.fulfill({ status: 201, json: { venda: { id: 1, forma_pagamento: 'misto' }, itens: [] } });
  });
  await page.goto('/login');
  await page.evaluate(t => localStorage.setItem('vf_token', t), token);
  await irAoPdv(page);
  await page.getByRole('button', { name: nome, exact: false }).click();
  return c;
}

async function irAoPdv(page: Page) {
  const pronta = page.waitForResponse(r => r.url().endsWith('/api/pix/mp/status'));
  await page.goto('/pdv');
  await pronta;
}

const finalizar = (page: Page) => page.getByRole('button', { name: /finalizar venda|retomar venda/i });
const guardada = (page: Page) => page.evaluate(() =>
  Object.keys(localStorage).filter(k => k.startsWith('vf_venda_aberta_v1')).length);

async function dividir(page: Page, partes: [string, string][]) {
  await page.getByRole('button', { name: 'Dividir', exact: true }).click();
  for (const [i, [forma, valor]] of partes.entries()) {
    await page.getByLabel(`Forma da parcela ${i + 1}`).selectOption(forma);
    await page.getByLabel(`Valor da parcela ${i + 1}`).fill(valor);
  }
}

/** Primeiro débito aprovado, segundo cancelado na maquininha: o momento do defeito. */
async function primeiraPagaSegundaCancelada(page: Page, c: Caixa) {
  await dividir(page, [['debito', '40'], ['debito', '5,50']]);
  c.estado['ORD-1'] = 'FINISHED';
  await finalizar(page).click();
  await expect.poll(() => c.point.length, { timeout: 10_000 }).toBe(2);
  await page.getByRole('button', { name: 'CANCELAR', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: /Já pago: R\$\s40,00\. Falta receber R\$\s5,50/ })).toBeVisible({ timeout: 10_000 });
}

test('segundo cliente troca o débito por PIX depois que o primeiro já pagou', async ({ page }) => {
  const c = await abrirCaixa(page, 'Produto divisão troca', 45.5);
  await primeiraPagaSegundaCancelada(page, c);
  await expect(page.getByLabel('Forma da parcela 1')).toBeDisabled();
  await expect(page.getByLabel('Valor da parcela 1')).toBeDisabled();
  await expect(page.getByTitle('Parcela 1 paga')).toBeVisible();

  await page.getByLabel('Forma da parcela 2').selectOption('pix');
  await finalizar(page).click();
  await expect(page.getByText(/venda finalizada/i)).toBeVisible({ timeout: 10_000 });
  expect(c.point.map(p => [p.forma, p.valor])).toEqual([['debito', 40], ['debito', 5.5]]);
  expect(c.point[1].pagamentos_anteriores).toEqual(['PAY-ORD-1']);
  expect(c.pix.map(p => p.valor)).toEqual([5.5]);
  expect(c.vendas).toHaveLength(1);
  expect(c.vendas[0].pagamentos).toEqual([
    { forma: 'debito', valor: 40, pagamento: { payment_id: 'PAY-ORD-1' } },
    { forma: 'pix', valor: 5.5, pix_mp_id: 'PIX-1' },
  ]);
  expect(await guardada(page)).toBe(0);
});

test('parte paga continua na venda depois de recarregar e de ir a Produtos', async ({ page }) => {
  const c = await abrirCaixa(page, 'Produto divisão recarga', 45.5);
  await primeiraPagaSegundaCancelada(page, c);
  await page.goto('/produtos');
  await expect(page.getByRole('heading', { name: /produtos/i }).first()).toBeVisible();
  await irAoPdv(page);
  await expect(page.getByText(/Já pago: R\$\s40,00/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Já pago: R\$\s40,00/)).toBeVisible();

  // O que falta pode virar qualquer forma, inclusive duas.
  await page.getByLabel('Forma da parcela 2').selectOption('dinheiro');
  await page.getByLabel('Valor da parcela 2').fill('2');
  await page.getByRole('button', { name: 'Adicionar parcela', exact: true }).click();
  await page.getByLabel('Forma da parcela 3').selectOption('credito');
  await page.getByLabel('Valor da parcela 3').fill('3,50');
  await page.getByLabel('Dinheiro recebido').fill('5');
  c.estado['ORD-3'] = 'FINISHED';
  await finalizar(page).click();
  await expect(page.getByText(/venda finalizada/i)).toBeVisible({ timeout: 10_000 });
  expect(c.point.map(p => p.valor)).toEqual([40, 5.5, 3.5]);
  expect(new Set(c.point.map(p => p.venda_uuid)).size).toBe(3);
  expect(c.vendas).toHaveLength(1);
  expect(c.vendas[0]).toMatchObject({ dinheiro_recebido: 5, pagamentos: [
    { forma: 'debito', valor: 40, pagamento: { payment_id: 'PAY-ORD-1' } },
    { forma: 'dinheiro', valor: 2 },
    { forma: 'credito', valor: 3.5, pagamento: { payment_id: 'PAY-ORD-3' } },
  ] });
  expect(await guardada(page)).toBe(0);
});

test('tela recarregada com o cartão na maquininha: acompanha a mesma cobrança', async ({ page }) => {
  const c = await abrirCaixa(page, 'Produto recarga cartão', 45.5);
  await page.getByRole('button', { name: 'Débito', exact: true }).click();
  await finalizar(page).click();
  await expect(page.getByText('Aguardando o pagamento na maquininha...')).toBeVisible({ timeout: 10_000 });
  page.on('dialog', d => void d.accept());
  await page.reload();
  c.estado['ORD-1'] = 'FINISHED';
  await expect(page.getByText(/venda finalizada/i)).toBeVisible({ timeout: 20_000 });
  expect(c.point).toHaveLength(1);
  expect(c.vendas).toHaveLength(1);
  expect(c.vendas[0]).toMatchObject({ forma_pagamento: 'debito', pagamento: { payment_id: 'PAY-ORD-1' }, referencia_checkout: c.point[0].venda_uuid });
  expect(await guardada(page)).toBe(0);
});

test('internet cai na segunda parcela: cancelar solta a tela e retomar confere a mesma', async ({ page }) => {
  const c = await abrirCaixa(page, 'Produto divisão sem rede', 45.5);
  await dividir(page, [['debito', '40'], ['debito', '5,50']]);
  c.estado['ORD-1'] = 'FINISHED';
  await finalizar(page).click();
  await expect.poll(() => c.point.length, { timeout: 10_000 }).toBe(2);
  c.semRede = true;
  await page.getByRole('button', { name: 'CANCELAR', exact: true }).click();
  await expect(page.getByText(/Há uma cobrança de R\$\s5,50 sem resposta/)).toBeVisible({ timeout: 20_000 });
  // Sem saber se o cartão passou, a forma não pode mudar.
  await expect(page.getByLabel('Forma da parcela 2')).toBeDisabled();

  c.semRede = false;
  c.estado['ORD-2'] = 'FINISHED';
  await finalizar(page).click();
  await expect(page.getByText(/venda finalizada/i)).toBeVisible({ timeout: 10_000 });
  expect(c.point).toHaveLength(2);
  expect((c.vendas[0].pagamentos as { pagamento: { payment_id: string } }[]).map(p => p.pagamento.payment_id)).toEqual(['PAY-ORD-1', 'PAY-ORD-2']);
});

test('desistência: cancelar a venda avisa o valor recebido e libera só o cartão dela', async ({ page }) => {
  const c = await abrirCaixa(page, 'Produto divisão desistência', 45.5);
  await primeiraPagaSegundaCancelada(page, c);
  const cancelar = page.getByRole('button', { name: 'Cancelar venda' });
  page.once('dialog', d => { expect(d.message()).toMatch(/já recebeu R\$\s40,00 no Débito.*devolva/s); void d.dismiss(); });
  await cancelar.click();
  await expect(page.getByText(/Já pago: R\$\s40,00/)).toBeVisible();
  page.once('dialog', d => void d.accept());
  await cancelar.click();
  await expect(page.getByText(/adicione produtos para/i)).toBeVisible();
  await expect.poll(() => c.liberadas).toEqual(['7']);
  expect(await guardada(page)).toBe(0);
  await page.reload();
  await expect(page.getByText(/adicione produtos para/i)).toBeVisible();
});

test('cartão aprovado e estoque recusado: corrige em Produtos e registra sem cobrar de novo', async ({ page }) => {
  const c = await abrirCaixa(page, 'Produto cartão estoque', 20);
  c.checkout = r => c.vendas.length === 1
    ? r.fulfill({ status: 400, json: { detail: { erros: ['Estoque insuficiente.'] } } })
    : r.fulfill({ status: 201, json: { venda: { id: 1, forma_pagamento: 'credito' }, itens: [] } });
  await page.getByRole('button', { name: 'Crédito', exact: true }).click();
  c.estado['ORD-1'] = 'FINISHED';
  await finalizar(page).click();
  await expect(page.getByText(/estoque insuficiente/i)).toBeVisible({ timeout: 10_000 });
  page.on('dialog', d => void d.accept());
  await page.goto('/produtos');
  await irAoPdv(page);
  await expect(page.getByText(/cartão desta venda já foi aprovado/i)).toBeVisible();
  await finalizar(page).click();
  await expect(page.getByText(/venda finalizada/i)).toBeVisible({ timeout: 10_000 });
  expect(c.point).toHaveLength(1);
  expect(c.vendas[1]).toMatchObject({ forma_pagamento: 'credito', pagamento: { payment_id: 'PAY-ORD-1' } });
});

test('PIX automático: recarregar a tela não perde a venda quando o pagamento cai', async ({ page }) => {
  const c = await abrirCaixa(page, 'Produto recarga PIX', 13);
  c.pixPago = false;
  let confirmadas = 0;
  await page.route('**/api/pix/mp/cobranca/PIX-1/confirmar', r => {
    confirmadas++;
    expect(r.request().postDataJSON()).toMatchObject({ valor: 13, itens: [{ quantidade: 1 }] });
    if (confirmadas === 1) return r.fulfill({ status: 400, json: { detail: 'Estoque insuficiente.' } });
    return r.fulfill({ json: { venda: { id: 1 }, itens: [] } });
  });
  await page.getByRole('button', { name: 'PIX', exact: true }).click();
  await finalizar(page).click();
  await expect(page.getByText('PAGAMENTO PIX')).toBeVisible();
  await page.reload();
  await expect(page.getByText('PAGAMENTO PIX')).toBeVisible({ timeout: 10_000 });
  c.pixPago = true;
  await expect(page.getByText('PIX APROVADO, VENDA NÃO FECHOU')).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Fechar', exact: true }).click();
  await finalizar(page).click();
  await expect(page.getByText(/PIX confirmado! Venda finalizada/i)).toBeVisible({ timeout: 10_000 });
  expect(c.pix).toHaveLength(1);
  expect(confirmadas).toBe(2);
  expect(await guardada(page)).toBe(0);
});

test('nada foi pago: cancelar o primeiro cartão devolve a divisão e o carrinho', async ({ page }) => {
  const c = await abrirCaixa(page, 'Produto divisão livre', 10, false);
  await dividir(page, [['debito', '6'], ['dinheiro', '4']]);
  await page.getByLabel('Dinheiro recebido').fill('4');
  await finalizar(page).click();
  await expect.poll(() => c.point.length).toBe(1);
  await page.getByRole('button', { name: 'CANCELAR', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pagamento único' })).toBeEnabled({ timeout: 10_000 });
  await expect(page.getByLabel('Desconto')).toBeEnabled();
  expect(await guardada(page)).toBe(0);
  await page.getByRole('button', { name: 'Pagamento único' }).click();
  await page.getByRole('button', { name: 'Dinheiro', exact: true }).click();
  await page.getByLabel('Dinheiro recebido').fill('10');
  await finalizar(page).click();
  await expect(page.getByText(/venda finalizada/i)).toBeVisible();
  expect(c.vendas[0]).toMatchObject({ forma_pagamento: 'dinheiro' });
  expect(c.vendas[0].pagamentos).toBeUndefined();
});
