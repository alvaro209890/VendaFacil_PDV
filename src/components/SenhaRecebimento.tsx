export default function SenhaRecebimento({ valor, onChange }: { valor: string; onChange: (valor: string) => void }) {
  return (
    <label className="block text-sm text-slate-300">
      Senha de recebimentos
      <input
        type="password"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        maxLength={128}
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-white outline-none focus:border-brand-500"
      />
    </label>
  );
}
