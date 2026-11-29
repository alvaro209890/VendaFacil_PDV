import { useState } from "react";
import { CheckCircle2, Wallet, X } from "lucide-react";
import { lerNumeroPtBr, moeda } from "../lib/numeros";
import {
  acertarContasCliente,
  FORMAS_RECEBIMENTO,
  type AcertoClienteResultado,
  type ContaReceber,
  type FormaRecebimento,
} from "../lib/api";

type Props = {
  cliente: { id: number; nome: string };
  contas: ContaReceber[];
  onFechar: () => void;
  onConcluido: () => void;
};

const campo =
  "w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-white outline-none focus:border-brand-500";
const botao =
  "rounded-lg px-4 py-2.5 text-sm font-medium transition-colors active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed";

export default function AcertarClienteModal({ cliente, contas, onFechar, onConcluido }: Props) {
  const total = contas.reduce((soma, c) => soma + c.valor_pendente, 0);
  const [texto, setTexto] = useState(total.toFixed(2).replace(".", ","));
  const [forma, setForma] = useState<FormaRecebimento>("dinheiro");
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);
  const [resultado, setResultado] = useState<AcertoClienteResultado | null>(null);
  const valor = lerNumeroPtBr(texto, 2);

  async function confirmar() {
    if (busy) return;
    if (valor === null || valor <= 0) {
      setErro("Digite um valor maior que zero.");
      return;
    }
    if (valor > total + 0.001) {
      setErro(`O total em aberto deste cliente é ${moeda(total)}.`);
      return;
    }
    setBusy(true);
    setErro("");
    try {
      const r = await acertarContasCliente(cliente.id, valor, forma);
      setResultado(r);
      onConcluido();
    } catch (err) {
      setErro((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-3" onClick={onFechar}>
      <div
        className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 p-4">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-white">Acertar cliente</h2>
            <p className="truncate text-xs text-slate-400">{cliente.nome}</p>
          </div>
          <button onClick={onFechar} className="px-1 text-xl leading-none text-slate-400 hover:text-white" aria-label="Fechar">
            <X size={20} />
          </button>
        </div>

        {resultado ? (
          <div className="space-y-4 p-5">
            <div className="flex items-center gap-3 rounded-xl border border-emerald-800 bg-emerald-900/20 p-4">
              <CheckCircle2 className="shrink-0 text-emerald-400" size={34} />
              <div>
                <p className="font-bold text-white">Acerto registrado</p>
                <p className="text-sm text-emerald-300">{moeda(resultado.aplicado)} recebidos</p>
              </div>
            </div>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-slate-300">
                <span>Contas quitadas</span>
                <span className="font-semibold text-white">{resultado.quitadas}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Saldo que ainda resta</span>
                <span className={resultado.restante > 0 ? "font-semibold text-amber-400" : "font-semibold text-emerald-400"}>
                  {moeda(resultado.restante)}
                </span>
              </div>
            </div>
            <button onClick={onFechar} className={`${botao} w-full bg-brand-600 text-white hover:bg-brand-500`}>
              Fechar
            </button>
          </div>
        ) : (
          <div className="space-y-4 p-4 sm:p-5">
            <div className="flex items-center gap-3 rounded-xl border border-slate-700 bg-slate-800/60 p-4">
              <Wallet className="shrink-0 text-brand-400" size={28} />
              <div className="min-w-0 flex-1">
                <p className="text-2xs font-black uppercase tracking-widest text-slate-500">Total em aberto</p>
                <p className="text-2xl font-black tracking-tight text-white">{moeda(total)}</p>
                <p className="text-2xs text-slate-500">
                  {contas.length} conta{contas.length === 1 ? "" : "s"} · recebe da mais antiga para a mais nova
                </p>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="valor-acerto" className="text-2xs font-black uppercase tracking-widest text-slate-500">
                  Valor do acerto
                </label>
                <button
                  type="button"
                  onClick={() => setTexto(total.toFixed(2).replace(".", ","))}
                  className="text-2xs font-bold uppercase tracking-wider text-brand-400 hover:text-brand-300"
                >
                  Todo o valor
                </button>
              </div>
              <input
                id="valor-acerto"
                type="text"
                inputMode="decimal"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                className={campo}
                autoFocus
              />
              <p className="mt-1 text-2xs text-slate-500">
                Pode ser o total ou uma parte. O que sobrar continua em Contas a Receber.
              </p>
            </div>

            <div>
              <label htmlFor="forma-acerto" className="mb-2 block text-2xs font-black uppercase tracking-widest text-slate-500">
                Forma recebida
              </label>
              <select
                id="forma-acerto"
                value={forma}
                onChange={(e) => setForma(e.target.value as FormaRecebimento)}
                className={campo}
              >
                {(Object.keys(FORMAS_RECEBIMENTO) as FormaRecebimento[]).map((f) => (
                  <option key={f} value={f}>
                    {FORMAS_RECEBIMENTO[f]}
                  </option>
                ))}
              </select>
            </div>

            {erro && (
              <div className="rounded-lg border border-red-800 bg-red-900/40 p-3 text-sm text-red-300">{erro}</div>
            )}

            <div className="flex gap-2 pt-1">
              <button onClick={onFechar} className={`${botao} flex-1 bg-slate-800 text-slate-300 hover:bg-slate-700`}>
                Cancelar
              </button>
              <button
                onClick={confirmar}
                disabled={busy}
                className={`${botao} flex-1 bg-brand-600 text-white hover:bg-brand-500`}
              >
                {busy ? "Acertando..." : "Confirmar acerto"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
