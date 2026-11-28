import { test, expect } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';

const api = 'http://127.0.0.1:3121';
// Mesma conta descartável dos outros harnesses, para os arquivos funcionarem em qualquer ordem.
const fixture = { usuario: 'e2e-carrinho', nome: 'Teste descartável', senha: 'fixture-e2e-carrinho' };
let token: string;

test.beforeAll(async ({ request }) => {
  let login = await request.post(`${api}/api/auth/login`, { data: fixture });
  if (login.status() === 401) login = await request.post(`${api}/api/auth/registro`, { data: fixture });
  expect(login.status()).toBe(200);
  token = (await login.json()).token;
});

async function abrirPdv(page: Page, request: APIRequestContext, codigo: string, estoque = 20) {
  const produto = await request.post(`${api}/api/produtos`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { nome: codigo, codigo_barras: codigo, preco_venda: 5, preco_custo: 2, estoque },
  });
  expect(produto.status()).toBe(201);
  await page.goto('/login');
  await page.evaluate(t => localStorage.setItem('vf_token', t), token);
  await page.goto('/pdv');
  await expect(page.getByRole('button', { name: new RegExp(codigo) })).toBeVisible();
  await page.getByPlaceholder(/Bipe o código/).focus();
}

test('M01: 6*código entra com 6 unidades, dica na busca e total multiplicado', async ({ page, request }, info) => {
  const codigo = `MUL-${info.testId}`;
  await abrirPdv(page, request, codigo);
  await page.keyboard.type('6*', { delay: 2 });
  await expect(page.getByText('6 × aguardando o código')).toBeVisible();
  await page.keyboard.type(codigo, { delay: 2 });
  await page.keyboard.press('Enter');
  await expect(page.getByRole("textbox", { name: `Quantidade de ${codigo}` })).toHaveValue('6');
  await expect(page.getByText('R$ 30,00').first()).toBeVisible();
  await expect(page.getByPlaceholder(/Bipe o código/)).toHaveValue('');
});

test('M02: bipe normal depois do multiplicador soma na mesma linha', async ({ page, request }, info) => {
  const codigo = `MUL-${info.testId}`;
  await abrirPdv(page, request, codigo);
  await page.keyboard.type(`6*${codigo}`, { delay: 2 });
  await page.keyboard.press('Enter');
  await page.keyboard.type(codigo, { delay: 2 });
  await page.keyboard.press('Enter');
  await expect(page.getByRole("textbox", { name: `Quantidade de ${codigo}` })).toHaveValue('7');
  await expect(page.getByText('R$ 35,00').first()).toBeVisible();
});

test('M03: multiplicador acima do estoque não entra e avisa quanto cabe', async ({ page, request }, info) => {
  const codigo = `MUL-${info.testId}`;
  await abrirPdv(page, request, codigo, 2);
  await page.keyboard.type(`6*${codigo}`, { delay: 2 });
  await page.keyboard.press('Enter');
  await expect(page.getByText(/Estoque insuficiente/)).toBeVisible();
  await expect(page.getByRole("textbox", { name: `Quantidade de ${codigo}` })).toHaveCount(0);
  await expect(page.getByText('Estou esperando!')).toBeVisible();
});

test('M04: 1*código entra com uma unidade só', async ({ page, request }, info) => {
  const codigo = `MUL-${info.testId}`;
  await abrirPdv(page, request, codigo);
  await page.keyboard.type(`1*${codigo}`, { delay: 2 });
  await page.keyboard.press('Enter');
  await expect(page.getByRole("textbox", { name: `Quantidade de ${codigo}` })).toHaveValue('1');
});

test('M05: 6* sozinho não vira produto nem cadastro — espera o bipe', async ({ page, request }, info) => {
  const codigo = `MUL-${info.testId}`;
  await abrirPdv(page, request, codigo);
  await page.keyboard.type('6*', { delay: 2 });
  await page.keyboard.press('Enter');
  await expect(page.getByText('6 × aguardando o código')).toBeVisible();
  await expect(page.getByRole('heading', { name: /Cadastro rápido|Novo produto|Cadastrar/i })).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: `Quantidade de ${codigo}` })).toHaveCount(0);
});
