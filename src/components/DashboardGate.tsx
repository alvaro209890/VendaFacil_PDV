import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, ShieldCheck, ShieldAlert } from "lucide-react";
import {
  ApiError,
  clearPainelSessao,
  entrarPainel,
  getPainelExpiraEm,
  getPainelToken,
  setPainelSessao,
  statusPainel,
} from "../lib/api";

/**
 * Porteiro do painel do dono (Dashboard e Relatórios).
 *
 * O app inteiro fica logado com a conta da loja; estes números (faturamento,
 * lucro, últimas vendas) são só do dono. A senha é própria, separada do login,
 * e o desbloqueio dura poucos minutos (o backend define; hoje 10).
 */
export default function DashboardGate({ children }: { children: React.ReactNode }) {
  const [estado, setEstado] = useState<"checando" | "fechado" | "aberto">("checando");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [expiraEm, setExpiraEm] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let vivo = true;
    statusPainel()
      .then((s) => {
        if (!vivo) return;
        if (!s.protegido) {
          setEstado("aberto");
          return;
        }
        if (s.pedir_ao_abrir) {
          clearPainelSessao();
          setEstado("fechado");
          return;
        }
        const exp = getPainelExpiraEm();
        if (getPainelToken() && exp * 1000 > Date.now()) {
          setExpiraEm(exp);
          setEstado("aberto");
          return;
        }
        clearPainelSessao();
        setEstado("fechado");
      })
      .catch((err) => {
        if (!vivo) return;
        setErro(err instanceof Error ? err.message : "Não foi possível consultar o painel.");
        setEstado("fechado");
      });
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    if (estado !== "aberto" || !expiraEm) return;
    const restante = expiraEm * 1000 - Date.now();
    if (restante <= 0) {
      bloquear();
      return;
    }
    const id = window.setTimeout(() => {
      clearPainelSessao();
      setExpiraEm(0);
      setErro("Sessão expirada. Digite a senha do painel de novo.");
      setEstado("fechado");
    }, restante);
    return () => window.clearTimeout(id);
  }, [estado, expiraEm]);

  useEffect(() => {
    if (estado === "fechado") {
      const id = window.setTimeout(() => inputRef.current?.focus(), 120);
      return () => window.clearTimeout(id);
    }
  }, [estado]);

  function bloquear() {
    clearPainelSessao();
    setExpiraEm(0);
    setSenha("");
    setErro("");
    setEstado("fechado");
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setErro("");
    setEnviando(true);
    try {
      const r = await entrarPainel(senha);
      setPainelSessao(r.token, r.expira_em);
      setExpiraEm(r.expira_em);
      setSenha("");
      setMostrarSenha(false);
      setEstado("aberto");
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível validar a senha.");
      inputRef.current?.focus();
      inputRef.current?.select();
    } finally {
      setEnviando(false);
    }
  }

  if (estado === "checando") {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
        <div className="w-12 h-12 border-4 border-brand-500/20 border-t-brand-500 rounded-full animate-spin" />
        <p className="text-slate-500 font-bold uppercase tracking-widest text-xs animate-pulse">
          Verificando o painel...
        </p>
      </div>
    );
  }

  if (estado === "aberto") {
    return (
      <>
        <div className="flex items-center justify-between gap-3 mb-5 pb-3 border-b border-slate-800/60">
          <span className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-emerald-400">
            <ShieldCheck size={15} />
            Painel do dono liberado
          </span>
          <button
            type="button"
            onClick={bloquear}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-700/60 bg-slate-900/60 text-slate-400 hover:text-white hover:border-slate-500 text-[10px] font-black uppercase tracking-widest transition-colors"
          >
            <LockKeyhole size={13} />
            Bloquear
          </button>
        </div>
        {children}
      </>
    );
  }

  return (
    <div className="flex items-start justify-center pt-4 sm:pt-10 pb-16">
      <div className="w-full max-w-md">
        <div className="relative overflow-hidden rounded-3xl border border-slate-800/70 bg-slate-900/60 backdrop-blur-xl shadow-2xl">
          <div className="absolute -right-12 -top-12 w-40 h-40 bg-brand-600/15 blur-3xl rounded-full pointer-events-none" />
          <div className="absolute -left-12 bottom-0 w-32 h-32 bg-violet-600/10 blur-3xl rounded-full pointer-events-none" />

          <div className="relative p-6 sm:p-8">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center text-white shadow-lg shadow-brand-500/20 mb-6">
              <LockKeyhole size={26} />
            </div>

            <h1 className="text-2xl font-black text-white tracking-tight">PAINEL PROTEGIDO</h1>
            <p className="text-slate-400 text-sm mt-2 leading-relaxed">
              Os números da loja — faturamento, lucro e últimas vendas — são visíveis só com a
              senha do dono.
            </p>

            <form onSubmit={enviar} className="mt-7 space-y-4">
              <div>
                <label
                  htmlFor="senha-painel"
                  className="text-[10px] font-black uppercase tracking-widest text-slate-500 block mb-2"
                >
                  Senha do painel
                </label>
                <div className="relative">
                  <input
                    id="senha-painel"
                    ref={inputRef}
                    type={mostrarSenha ? "text" : "password"}
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    autoComplete="current-password"
                    autoCapitalize="off"
                    spellCheck={false}
                    placeholder="Digite a senha do dono"
                    className="w-full bg-slate-950/70 border border-slate-700/70 rounded-xl px-4 py-3.5 pr-12 text-white placeholder:text-slate-600 font-semibold focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarSenha((v) => !v)}
                    aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-200 rounded-lg"
                  >
                    {mostrarSenha ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {erro && (
                <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-red-300 text-xs font-semibold">
                  <ShieldAlert size={16} className="shrink-0 mt-0.5" />
                  <span>{erro}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={enviando || !senha}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black uppercase tracking-widest text-xs py-4 transition-colors shadow-lg shadow-brand-600/20"
              >
                {enviando ? "Conferindo..." : "Desbloquear painel"}
                {!enviando && <ArrowRight size={16} />}
              </button>
            </form>

            <p className="text-slate-600 text-[10px] font-bold uppercase tracking-widest mt-6 text-center">
              O caixa continua funcionando normalmente sem esta senha
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
