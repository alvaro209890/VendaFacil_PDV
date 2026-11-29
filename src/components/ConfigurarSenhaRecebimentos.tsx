import { useState, type FormEvent } from "react";
import { definirSenhaRecebimentos, type StatusSenhaRecebimentos } from "../lib/api";

type Props = {
  status: StatusSenhaRecebimentos;
  onFechar: () => void;
  onConcluido: (status: StatusSenhaRecebimentos) => void;
};
const campo = "mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-white outline-none focus:border-brand-500";

export default function ConfigurarSenhaRecebimentos({ status, onFechar, onConcluido }: Props) {
  const [titular, setTitular] = useState(status.titular);
  const [operador, setOperador] = useState(status.operador);
  const [atual, setAtual] = useState("");
  const [senhaTitular, setSenhaTitular] = useState("");
  const [senhaOperador, setSenhaOperador] = useState("");
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErro("");
    try {
      const config = await definirSenhaRecebimentos({
        titular, operador,
        senha_titular: senhaTitular || undefined,
        senha_operador: senhaOperador,
        senha_atual: atual || undefined,
      });
      onConcluido(config);
    } catch (err) {
      setErro((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4">
      <form aria-label="Senhas de recebimentos" role="dialog" aria-modal="true" onSubmit={salvar}
        className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl">
        <h2 className="text-lg font-bold text-white">Senhas de recebimentos</h2>
        <p className="text-sm text-slate-400">O titular pode autorizar recebimentos e abrir o Dashboard e os Relatórios. A segunda pessoa pode autorizar recebimentos. A baixa guarda o nome da pessoa que a autorizou.</p>
        <fieldset disabled={busy} className="space-y-3">
          {status.painel_protegido && (
            <label className="block text-sm text-slate-300">
              Senha atual do titular
              <input type="password" maxLength={128} autoComplete="off" className={campo} value={atual} onChange={(e) => setAtual(e.target.value)} required />
            </label>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-slate-300">
              Nome do titular
              <input maxLength={80} className={campo} value={titular} onChange={(e) => setTitular(e.target.value)} required />
            </label>
            <label className="block text-sm text-slate-300">
              {status.painel_protegido ? "Nova senha do titular (opcional)" : "Senha do titular"}
              <input type="password" minLength={10} maxLength={128} autoComplete="new-password" className={campo} value={senhaTitular} onChange={(e) => setSenhaTitular(e.target.value)} required={!status.painel_protegido} />
            </label>
            <label className="block text-sm text-slate-300">
              Nome da segunda pessoa
              <input maxLength={80} className={campo} value={operador} onChange={(e) => setOperador(e.target.value)} required />
            </label>
            <label className="block text-sm text-slate-300">
              Senha da segunda pessoa
              <input type="password" minLength={10} maxLength={128} autoComplete="new-password" className={campo} value={senhaOperador} onChange={(e) => setSenhaOperador(e.target.value)} required />
            </label>
          </div>
        </fieldset>
        {erro && <p role="alert" className="text-sm text-red-300">{erro}</p>}
        <div className="flex gap-2">
          <button type="button" onClick={onFechar} disabled={busy} className="flex-1 rounded-lg bg-slate-800 p-2.5 text-sm text-slate-300">Cancelar</button>
          <button type="submit" disabled={busy} className="flex-1 rounded-lg bg-brand-600 p-2.5 text-sm font-medium text-white">{busy ? "Salvando…" : "Salvar senhas"}</button>
        </div>
      </form>
    </div>
  );
}
