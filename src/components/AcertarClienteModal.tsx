import { useRef, useState, type FormEvent } from "react";
import { CheckCircle2, Wallet, X } from "lucide-react";
import { lerNumeroPtBr, moeda } from "../lib/numeros";
import {
  acertarContasCliente,
  gerarPixAcerto,
  type AcertoClienteResultado,
  type ContaReceber,
  type FormaRecebimento,
  type PixQrCodeResponse,
} from "../lib/api";
import SenhaRecebimento from "./SenhaRecebimento";

type Props = {
  cliente: { id: number; nome: string };
  contas: ContaReceber[];
  mesInicial?: string;
  exigeSenha: boolean;
  onFechar: () => void;
  onConcluido: () => void;
};

const campo =
  "w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-white outline-none focus:border-brand-500";
const botao =
  "rounded-lg px-4 py-2.5 text-sm font-medium transition-colors active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed";
const formatarMes = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
const mesLocal = new Intl.DateTimeFormat("sv-SE", { year: "numeric", month: "2-digit", timeZone: "America/Cuiaba" });

function nomeMes(mes: string) {
  return formatarMes.format(new Date(`${mes}-01T12:00:00Z`));
}

export default function AcertarClienteModal({ cliente, contas, mesInicial, exigeSenha, onFechar, onConcluido }: Props) {
  const meses = [...new Set(contas.flatMap((c) => c.mes_origem ? [c.mes_origem] : []))].sort().reverse();
  const [mes, setMes] = useState(() => {
    const atual = mesLocal.format(new Date());
    if (mesInicial && meses.includes(mesInicial)) return mesInicial;
    return meses.includes(atual) ? atual : meses[0];
  });
  const [quitar, setQuitar] = useState(true);
  const [texto, setTexto] = useState("");
  const [metodo, setMetodo] = useState<FormaRecebimento | "pix_qr">("dinheiro");
  const [pix, setPix] = useState<PixQrCodeResponse | null>(null);
  const [copiado, setCopiado] = useState(false);
  const forma = metodo === "pix_qr" ? "pix" : metodo;
  const gerandoPix = metodo === "pix_qr" && !pix;
  const [senha, setSenha] = useState("");
  const [conferido, setConferido] = useState(false);
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);
  const [resultado, setResultado] = useState<AcertoClienteResultado | null>(null);
  const operando = useRef(false);
  const tentativa = useRef<{ chave: string; referencia: string } | null>(null);
  const doMes = contas.filter((c) => c.mes_origem === mes);
  const total = doMes.reduce((centavos, c) => centavos + Math.round(c.valor_pendente * 100), 0) / 100;
  const valor = quitar ? total : lerNumeroPtBr(texto, 2);

  async function confirmar(e: FormEvent) {
    e.preventDefault();
    if (operando.current) return;
    if (!mes || valor === null || valor <= 0) {
      setErro("Selecione o mês e informe um valor maior que zero.");
      return;
    }
    if (valor > total) {
      setErro(`O saldo do mês é ${moeda(total)}.`);
      return;
    }
    if (exigeSenha && !senha) {
      setErro("Informe a senha de recebimentos.");
      return;
    }
    if (forma !== "dinheiro" && !gerandoPix && !conferido) return;

    const chave = JSON.stringify([mes, valor, forma, quitar]);
    if (tentativa.current?.chave !== chave) tentativa.current = { chave, referencia: crypto.randomUUID() };
    operando.current = true;
    setBusy(true);
    setErro("");
    try {
      const dados = { mes, valor, forma, quitar, senha: senha || undefined, referencia: tentativa.current.referencia };
      if (gerandoPix) {
        setPix((await gerarPixAcerto(cliente.id, dados)).pix);
      } else {
        setResultado(await acertarContasCliente(cliente.id, dados));
        onConcluido();
      }
    } catch (err) {
      setErro((err as Error).message);
    } finally {
      setSenha("");
      operando.current = false;
      setBusy(false);
    }
  }

  async function copiarPix() {
    if (!pix) return;
    try {
      await navigator.clipboard.writeText(pix.payload);
      setCopiado(true);
    } catch {
      setErro("Selecione o código no campo Pix copia e cola e copie manualmente.");
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-3" onClick={() => !busy && onFechar()}>
      <section
        aria-label={`Acertar fiado de ${cliente.nome}`}
        role="dialog"
        aria-modal="true"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 p-4">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-white">Acertar fiado do mês</h2>
            <p className="truncate text-sm text-slate-400">{cliente.nome}</p>
          </div>
          <button type="button" disabled={busy} onClick={onFechar} className="px-1 text-slate-400 hover:text-white" aria-label="Fechar">
            <X size={20} />
          </button>
        </div>

        {resultado ? (
          <div className="space-y-4 p-5">
            <div className="flex items-center gap-3 rounded-xl border border-emerald-800 bg-emerald-900/20 p-4">
              <CheckCircle2 className="shrink-0 text-emerald-400" size={34} />
              <div>
                <p className="font-bold text-white">Acerto registrado</p>
                <p className="text-sm text-emerald-300">{moeda(resultado.aplicado)} recebidos em {nomeMes(mes)}</p>
              </div>
            </div>
            <div className="space-y-1 text-sm">
              <p className="flex justify-between text-slate-300"><span>Contas quitadas</span><strong>{resultado.quitadas}</strong></p>
              <p className="flex justify-between text-slate-300"><span>Saldo restante do mês</span><strong>{moeda(resultado.restante)}</strong></p>
              {resultado.autorizado_por && <p className="flex justify-between text-slate-300"><span>Autorizado por</span><strong>{resultado.autorizado_por}</strong></p>}
            </div>
            <button onClick={onFechar} className={`${botao} w-full bg-brand-600 text-white hover:bg-brand-500`}>Fechar</button>
          </div>
        ) : (
          <form className="space-y-4 p-4 sm:p-5" onSubmit={confirmar}>
            <fieldset disabled={busy || !!pix} className="space-y-4 disabled:opacity-70">
              <label className="block text-sm text-slate-300">
                Mês da compra ou do lançamento
                <select className={`${campo} mt-1`} value={mes} onChange={(e) => {
                  setMes(e.target.value);
                  setTexto("");
                  setConferido(false);
                  setErro("");
                }}>
                  {meses.map((m) => <option key={m} value={m}>{nomeMes(m)}</option>)}
                </select>
              </label>
              <div className="flex items-center gap-3 rounded-xl border border-slate-700 bg-slate-800/60 p-3">
                <Wallet className="shrink-0 text-brand-400" size={24} />
                <div>
                  <p className="text-sm text-slate-300">Em aberto no mês</p>
                  <p className="text-xl font-bold text-white">{moeda(total)}</p>
                  <p className="text-xs text-slate-400">{doMes.length} conta{doMes.length === 1 ? "" : "s"}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2" aria-label="Tipo de acerto">
                <button
                  type="button"
                  aria-pressed={quitar}
                  onClick={() => { setQuitar(true); setConferido(false); setErro(""); }}
                  className={`${botao} border ${quitar ? "border-brand-500 bg-brand-600/20 text-brand-300" : "border-slate-700 bg-slate-800 text-slate-300"}`}
                >Quitar mês</button>
                <button
                  type="button"
                  aria-pressed={!quitar}
                  onClick={() => { setQuitar(false); setConferido(false); setErro(""); }}
                  className={`${botao} border ${!quitar ? "border-brand-500 bg-brand-600/20 text-brand-300" : "border-slate-700 bg-slate-800 text-slate-300"}`}
                >Acerto parcial</button>
              </div>
              {!quitar && (
                <label className="block text-sm text-slate-300">
                  Valor a receber
                  <input className={`${campo} mt-1`} inputMode="decimal" value={texto} onChange={(e) => {
                    setTexto(e.target.value);
                    setConferido(false);
                  }} required />
                  <span className="mt-1 block text-xs text-slate-400">O valor abate primeiro as contas mais antigas deste mês.</span>
                </label>
              )}
              <label className="block text-sm text-slate-300">
                Como receber
                <select className={`${campo} mt-1`} value={metodo} onChange={(e) => {
                  setMetodo(e.target.value as FormaRecebimento | "pix_qr");
                  setConferido(false);
                  setErro("");
                }}>
                  <option value="dinheiro">Dinheiro recebido</option>
                  <option value="pix_qr">Gerar PIX com QR Code e copia e cola</option>
                  <option value="pix">PIX já recebido</option>
                  <option value="debito">Débito já recebido</option>
                  <option value="credito">Crédito já recebido</option>
                </select>
              </label>
            </fieldset>
            {pix && (
              <div className="space-y-3 rounded-xl border border-brand-700 bg-brand-900/20 p-3 text-center">
                <p className="text-sm font-semibold text-white">PIX de {moeda(valor ?? 0)}</p>
                <img src={`data:image/png;base64,${pix.qr_base64}`} alt="QR Code PIX do acerto mensal" className="mx-auto h-36 w-36 rounded-lg bg-white p-2" />
                <label className="block text-left text-sm text-slate-300">
                  Pix copia e cola
                  <textarea readOnly value={pix.payload} onFocus={(e) => e.target.select()} className={`${campo} mt-1 h-16 resize-none text-xs`} />
                </label>
                <button type="button" onClick={() => void copiarPix()} className={`${botao} bg-brand-600 text-white`}>
                  {copiado ? "Código copiado" : "Copiar código PIX"}
                </button>
                <p className="text-xs text-slate-300">Confira o crédito na conta da loja antes de confirmar o recebimento.</p>
              </div>
            )}
            <fieldset disabled={busy} className="space-y-4">
              {forma !== "dinheiro" && !gerandoPix && (
                <label className="flex items-start gap-2 text-sm text-slate-300">
                  <input type="checkbox" checked={conferido} onChange={(e) => setConferido(e.target.checked)} className="mt-1 accent-brand-500" />
                  Conferi que este valor já foi recebido.
                </label>
              )}
              {exigeSenha && <SenhaRecebimento valor={senha} onChange={setSenha} />}
            </fieldset>
            {erro && <p role="alert" className="rounded-lg border border-red-800 bg-red-900/40 p-3 text-sm text-red-300">{erro}</p>}
            <div className="flex gap-2">
              <button type="button" onClick={onFechar} disabled={busy} className={`${botao} flex-1 bg-slate-800 text-slate-300`}>Cancelar</button>
              <button type="submit" disabled={busy || !mes || (forma !== "dinheiro" && !gerandoPix && !conferido)} className={`${botao} flex-1 bg-brand-600 text-white hover:bg-brand-500`}>
                {busy ? "Aguarde…" : gerandoPix ? "Gerar PIX" : quitar ? "Confirmar quitação" : "Registrar acerto parcial"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
