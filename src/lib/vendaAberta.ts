import type { ItemCheckoutPix, PagamentoEletronico, ParcelaVenda } from './api';

// Venda com dinheiro já recebido (ou cobrança sem resposta) e ainda não registrada.
// Fica no disco do caixa: recarregar, fechar a janela ou ir a Produtos não pode
// separar o pagamento da venda dele (caso do caixa do James, 25/12/2026).

export type PlanoDividido = {
  parcelas: ParcelaVenda[];
  /** Quem cobra cada parcela; `null` = só confere no fechamento (dinheiro, fiado). */
  meios: ('point' | 'pix_mp' | 'pix_manual' | null)[];
  quitadas: boolean[];
  /** Parcela em cobrança agora. */
  atual: number;
  referencia: string;
  tentativa: number;
  /** O registro da venda foi enviado e a resposta não chegou: só vale repetir igual. */
  incerto?: boolean;
};

/** Fotografia do carrinho com que a venda no PIX automático fecha. */
export type FotoVendaPix = {
  itens: ItemCheckoutPix[];
  desconto: number;
  total: number;
  subtotal: number;
  recebido: number;
  troco: number;
  clienteFiado: number | '';
  emitirNota: boolean;
  cpf: string;
};

/** Cobrança enviada cujo resultado ainda não chegou à tela. */
export type CobrancaEmVoo =
  | { tipo: 'point'; id?: string; forma: string; valor: number; referencia: string }
  | { tipo: 'pix'; id: string; valor: number; foto?: FotoVendaPix };

export type VendaAberta = {
  versao: 1;
  desconto: string;
  recebido: string;
  clienteFiado: number | '';
  emitirNota: boolean;
  cpf: string;
  plano?: PlanoDividido;
  /** Venda de pagamento único com o cartão já aprovado. */
  cartao?: { forma: string; valor: number; referencia: string; pagamento: PagamentoEletronico };
  emVoo?: CobrancaEmVoo;
};

const lista = (v: unknown, tamanho: number) => Array.isArray(v) && v.length === tamanho;

function planoValido(p: PlanoDividido | undefined): boolean {
  if (!p) return true;
  const n = Array.isArray(p.parcelas) ? p.parcelas.length : 0;
  return n >= 1 && lista(p.meios, n) && lista(p.quitadas, n)
    && Number.isInteger(p.atual) && p.atual >= 0 && p.atual < n && Number.isInteger(p.tentativa)
    && typeof p.referencia === 'string' && !!p.referencia
    && p.parcelas.every(x => !!x && typeof x.forma === 'string' && Number.isFinite(x.valor) && x.valor > 0);
}

export function lerVendaAberta(chave: string): VendaAberta | null {
  try {
    const v = JSON.parse(localStorage.getItem(chave) || 'null') as VendaAberta | null;
    if (!v || v.versao !== 1 || !(v.plano || v.cartao || v.emVoo) || !planoValido(v.plano)) return null;
    if (v.cartao && !(v.cartao.pagamento?.payment_id && v.cartao.referencia)) return null;
    if (v.emVoo?.tipo === 'pix' && !v.emVoo.id) return null;
    if (v.emVoo?.tipo === 'pix' && !v.emVoo.foto && !v.plano) return null;
    if (v.emVoo?.tipo === 'point' && !v.emVoo.referencia) return null;
    return {
      ...v, desconto: String(v.desconto ?? ''), recebido: String(v.recebido ?? ''),
      clienteFiado: typeof v.clienteFiado === 'number' ? v.clienteFiado : '',
      emitirNota: !!v.emitirNota, cpf: String(v.cpf ?? ''),
    };
  } catch {
    return null;
  }
}

/** `null` apaga. Devolve false quando o navegador recusa gravar. */
export function salvarVendaAberta(chave: string, venda: VendaAberta | null): boolean {
  try {
    if (venda) localStorage.setItem(chave, JSON.stringify(venda));
    else localStorage.removeItem(chave);
    return true;
  } catch {
    return false;
  }
}
