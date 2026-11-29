import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { lerNumeroPtBr, moeda } from "../lib/numeros";
import CampoData from "../components/CampoData";
import ReceberFiadoModal from "../components/ReceberFiadoModal";
import AcertarClienteModal from "../components/AcertarClienteModal";
import ConfigurarSenhaRecebimentos from "../components/ConfigurarSenhaRecebimentos";
import ExtratoClienteModal from "../components/ExtratoCliente";
import { FORMAS_RECEBIMENTO } from "../lib/api";
import type { FormaRecebimento, PixFiado } from "../lib/api";
import type { CalendarioData } from "../../painel/static/calendario.js";
import {
  listarContasReceber,
  criarContaReceber,
  cancelarContaReceber,
  obterContaReceber,
  listarClientes,
  statusSenhaRecebimentos,
  type StatusSenhaRecebimentos,
  type ContaReceber,
  type Cliente,
} from "../lib/api";

const STATUS_LABELS: Record<string, string> = {
  aberto: "Em aberto",
  pendente: "Pendente",
  parcial: "Parcial",
  pago: "Pago",
  cancelado: "Cancelado",
};

const STATUS_COLORS: Record<string, string> = {
  pendente: "bg-yellow-900/30 text-yellow-400 border-yellow-800",
  parcial: "bg-blue-900/30 text-blue-400 border-blue-800",
  pago: "bg-green-900/30 text-green-400 border-green-800",
  cancelado: "bg-slate-800 text-slate-500 border-slate-700",
};

const filtroCampo = "w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 focus:border-brand-500 focus:outline-none";
const mesFormat = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });

export default function ContasReceber() {
  const [contas, setContas] = useState<ContaReceber[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState("aberto");
  const [busca, setBusca] = useState("");
  const [mes, setMes] = useState("");
  const [formaFiltro, setFormaFiltro] = useState("");
  const [autorFiltro, setAutorFiltro] = useState("");
  const [statusSenha, setStatusSenha] = useState<StatusSenhaRecebimentos | null>(null);
  const [configurandoSenha, setConfigurandoSenha] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [recebendo, setRecebendo] = useState<ContaReceber | null>(null);
  const [acertando, setAcertando] = useState<{ id: number; nome: string; contas: ContaReceber[] } | null>(null);
  const [pixSalvo, setPixSalvo] = useState<PixFiado | undefined>();
  const [detalheCompra, setDetalheCompra] = useState<ContaReceber | null>(null);
  const [extratoDe, setExtratoDe] = useState<{ id: number; nome: string } | null>(null);
  const [formClienteId, setFormClienteId] = useState<number | "">("");
  const [formValor, setFormValor] = useState("");
  const [formVencimento, setFormVencimento] = useState("");
  const vencimentoRef = useRef<CalendarioData>(null);
  const [formObs, setFormObs] = useState("");
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  const carregar = useCallback(async () => {
    try {
      // Sempre todas: o filtro é aplicado na tela e a seção "Acertar por cliente"
      // precisa do saldo completo, independente do filtro escolhido.
      const [data, cli, protecao] = await Promise.all([
        listarContasReceber(),
        listarClientes(),
        statusSenhaRecebimentos().catch(() => null),
      ]);
      setContas(data.contas);
      setClientes(cli.clientes);
      setStatusSenha(protecao);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function verCompra(id: number) {
    try {
      const { conta } = await obterContaReceber(id);
      setDetalheCompra(conta);
    } catch (err) {
      setMsg({ tipo: "erro", texto: (err as Error).message });
    }
  }

  function resetForm() {
    setFormClienteId("");
    setFormValor("");
    setFormVencimento("");
    setFormObs("");
  }

  async function handleCriar() {
    const vencimento = vencimentoRef.current ? vencimentoRef.current.confirmar() : formVencimento;
    if (vencimento === null) return;
    const valor = lerNumeroPtBr(formValor, 2);
    if (valor === null || valor <= 0) {
      setMsg({ tipo: "erro", texto: "Valor inválido." });
      return;
    }
    setMsg(null);
    try {
      await criarContaReceber({
        cliente_id: formClienteId || null,
        valor_total: valor,
        data_vencimento: vencimento || null,
        observacao: formObs,
      });
      setShowModal(false);
      resetForm();
      await carregar();
      setMsg({ tipo: "ok", texto: "Conta criada!" });
    } catch (err) {
      setMsg({ tipo: "erro", texto: (err as Error).message });
    }
  }

  const pagamentoConcluido = useCallback(() => {
    setRecebendo(null);
    setFiltro("");
    void carregar();
    setMsg({ tipo: "ok", texto: "Pagamento registrado com a forma escolhida!" });
  }, [carregar]);

  async function handleCancelar(id: number) {
    if (!confirm("Cancelar esta conta?")) return;
    try {
      await cancelarContaReceber(id);
      await carregar();
    } catch (err) {
      setMsg({ tipo: "erro", texto: (err as Error).message });
    }
  }

  const meses = [...new Set(contas.flatMap((c) => c.mes_origem ? [c.mes_origem] : []))].sort().reverse();
  const autores = [...new Set(contas.flatMap((c) =>
    c.pagamentos?.flatMap((p) => p.autorizado_por ? [p.autorizado_por] : []) || []
  ))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const nomeBuscado = busca.trim().toLocaleLowerCase("pt-BR");
  const contasDoCliente = contas.filter((c) => !nomeBuscado || (c.cliente_nome || "Sem cliente").toLocaleLowerCase("pt-BR").includes(nomeBuscado));
  const contasDoMes = contasDoCliente.filter((c) => !mes || c.mes_origem === mes);
  const contasExibidas = contasDoMes.filter((c) => {
    const situacao = !filtro || c.status === filtro || (filtro === "aberto" && c.valor_pendente > 0 && c.status !== "cancelado");
    return situacao && ((!formaFiltro && !autorFiltro) || c.pagamentos?.some((p) =>
      (!formaFiltro || p.forma === formaFiltro) && (!autorFiltro || p.autorizado_por === autorFiltro)
    ));
  });

  const totalPendente = contasDoMes
    .filter((c) => c.status === "pendente" || c.status === "parcial")
    .reduce((acc, c) => acc + c.valor_pendente, 0);

  const porCliente = useMemo(() => {
    const mapa = new Map<number, { id: number; nome: string; contas: ContaReceber[]; total: number }>();
    for (const c of contas) {
      if (!c.cliente_id || !c.mes_origem || (c.status !== "pendente" && c.status !== "parcial") || c.valor_pendente <= 0) continue;
      const atual = mapa.get(c.cliente_id) ?? {
        id: c.cliente_id,
        nome: c.cliente_nome || `Cliente #${c.cliente_id}`,
        contas: [],
        total: 0,
      };
      atual.contas.push(c);
      atual.total += c.valor_pendente;
      mapa.set(c.cliente_id, atual);
    }
    return [...mapa.values()].sort((a, b) => b.total - a.total);
  }, [contas]);
  const grupos = porCliente.flatMap((c) => {
    if (nomeBuscado && !c.nome.toLocaleLowerCase("pt-BR").includes(nomeBuscado)) return [];
    const doMes = c.contas.filter((conta) => !mes || conta.mes_origem === mes);
    if (!doMes.length) return [];
    return [{ ...c, numContas: doMes.length, total: doMes.reduce((soma, conta) => soma + conta.valor_pendente, 0) }];
  }).sort((a, b) => b.total - a.total);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-white">Contas a Receber</h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
            Pendente: <span className="text-brand-400 font-medium">{moeda(totalPendente)}</span>
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <button
            onClick={() => setConfigurandoSenha(true)}
            disabled={!statusSenha}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50"
          >
            Senhas de recebimentos
          </button>
          <button
            onClick={() => { resetForm(); setShowModal(true); }}
            className="shrink-0 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-500 sm:px-4 sm:py-2"
          >
            + Nova
          </button>
        </div>
      </div>

      {msg && (
        <div className={`p-3 rounded-lg text-sm ${msg.tipo === "ok" ? "bg-green-900/50 text-green-400" : "bg-red-900/50 text-red-400"}`}>
          {msg.texto}
        </div>
      )}

      <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-800 bg-slate-900 p-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1 text-xs font-medium text-slate-300">
          Cliente
          <input value={busca} onChange={(e) => setBusca(e.target.value)} type="search" placeholder="Buscar pelo nome" className={filtroCampo} />
        </label>
        <label className="space-y-1 text-xs font-medium text-slate-300">
          Mês da compra ou do lançamento
          <select value={mes} onChange={(e) => setMes(e.target.value)} className={filtroCampo}>
            <option value="">Todos os meses</option>
            {meses.map((m) => <option key={m} value={m}>{mesFormat.format(new Date(`${m}-01T12:00:00Z`))}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-xs font-medium text-slate-300">
          Forma recebida
          <select value={formaFiltro} onChange={(e) => setFormaFiltro(e.target.value)} className={filtroCampo}>
            <option value="">Todas as formas</option>
            {Object.entries(FORMAS_RECEBIMENTO).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-xs font-medium text-slate-300">
          Autorizado por
          <select value={autorFiltro} onChange={(e) => setAutorFiltro(e.target.value)} className={filtroCampo}>
            <option value="">Todas as pessoas</option>
            {autores.map((autor) => <option key={autor} value={autor}>{autor}</option>)}
          </select>
        </label>
      </div>

      {grupos.length > 0 && (
        <section className="rounded-xl border border-slate-800 bg-slate-900 p-3 sm:p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white">Acertar por cliente</h2>
          </div>
          <div className="grid gap-2">
            {grupos.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-800/40 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-white">{c.nome}</p>
                  <p className="text-2xs text-slate-500">
                    {c.numContas} conta{c.numContas === 1 ? "" : "s"} em aberto
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="text-sm font-semibold text-brand-400">{moeda(c.total)}</span>
                  <button
                    onClick={() => setAcertando({ id: c.id, nome: c.nome, contas: c.contas })}
                    className="rounded-lg bg-green-900/30 px-3 py-1.5 text-2xs font-medium text-green-400 transition-colors hover:bg-green-900/50 active:scale-95 sm:text-xs"
                  >
                    Acertar mês
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filtros */}
      <div className="flex gap-1.5 sm:gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {["aberto", "", "pendente", "parcial", "pago", "cancelado"].map((s) => (
          <button
            key={s}
            onClick={() => setFiltro(s)}
            aria-pressed={filtro === s}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-2xs sm:text-xs font-medium whitespace-nowrap transition-colors active:scale-95 ${
              filtro === s
                ? "bg-brand-600/20 text-brand-400 border border-brand-600/30"
                : "bg-slate-800 text-slate-400 hover:text-white border border-slate-700"
            }`}
          >
            {s ? STATUS_LABELS[s] : "Todas"}
          </button>
        ))}
      </div>

      {/* Lista */}
      {contasExibidas.length === 0 ? (
        <div className="text-center py-8 sm:py-12 text-slate-500 text-sm">Nenhuma conta encontrada.</div>
      ) : (
        <div className="grid gap-3">
          {contasExibidas.map((c) => (
            <div key={c.id} className="bg-slate-900 rounded-xl p-3 sm:p-4 border border-slate-800">
              <div className="flex flex-col min-[460px]:flex-row min-[460px]:items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-white font-medium text-sm sm:text-base truncate">{c.cliente_nome || "Sem cliente"}</h3>
                    {c.cliente_id && (
                      <button
                        onClick={() => setExtratoDe({ id: c.cliente_id as number, nome: c.cliente_nome || "Cliente" })}
                        className="text-2xs text-brand-400 hover:text-brand-300 underline shrink-0"
                      >
                        Extrato
                      </button>
                    )}
                    <span className={`px-2 py-0.5 rounded-full text-2xs sm:text-xs border shrink-0 ${STATUS_COLORS[c.status] || ""}`}>
                      {STATUS_LABELS[c.status] || c.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1.5 text-xs sm:text-sm">
                    <span className="text-brand-400 font-semibold">
                      {moeda(c.valor_total)}
                      {c.valor_pendente < c.valor_total && (
                        <span className="text-slate-400 font-normal ml-1">
                          ({moeda(c.valor_pendente)} pendente)
                        </span>
                      )}
                    </span>
                    {c.data_vencimento && <span className="text-slate-400">Vence: {c.data_vencimento.slice(0, 10).split("-").reverse().join("/")}</span>}
                    {c.observacao && <span className="text-slate-500 text-2xs sm:text-xs w-full">{c.observacao}</span>}
                  </div>
                </div>
                {(c.status === "pendente" || c.status === "parcial") && (
                  <div className="grid grid-cols-2 gap-2 w-full min-[460px]:w-auto shrink-0">
                    <button
                      onClick={() => { setMsg(null); setPixSalvo(undefined); setRecebendo(c); }}
                      className="px-2 sm:px-3 py-1 sm:py-1.5 text-2xs sm:text-xs bg-green-900/30 hover:bg-green-900/50 text-green-400 rounded-lg transition-colors active:scale-95"
                    >
                      {c.cobranca_pendente ? "Acompanhar cobrança" : "Receber"}
                    </button>
                    <button
                      onClick={() => handleCancelar(c.id)}
                      className="px-2 sm:px-3 py-1 sm:py-1.5 text-2xs sm:text-xs bg-red-900/30 hover:bg-red-900/50 text-red-400 rounded-lg transition-colors active:scale-95"
                    >
                      Cancelar
                    </button>
                  </div>
                )}
              </div>
              {(c.status === 'pendente' || c.status === 'parcial') && !!c.pix_pendentes?.length && (
                <div className="mt-3 space-y-2 border-t border-slate-800 pt-2">
                  <p className="text-xs text-slate-400">PIX gerado · aguardando conferência · maquininha livre</p>
                  {c.pix_pendentes.map(p => <button key={p.id} onClick={() => { setPixSalvo(p); setRecebendo(c); }} className="mr-2 rounded-lg bg-brand-900/30 px-3 py-2 text-xs text-brand-300">Ver PIX de {moeda(p.valor)}</button>)}
                </div>
              )}
              {c.venda_id && (
                <button
                  onClick={() => void verCompra(c.id)}
                  className="mt-2 text-2xs text-slate-400 hover:text-white underline"
                >
                  Ver o que foi comprado
                </button>
              )}
              {c.pagamentos && c.pagamentos.length > 0 && (
                <div className="mt-3 border-t border-slate-800 pt-2">
                  <p className="text-2xs text-slate-500 mb-1">Histórico</p>
                  {c.pagamentos.map((p) => (
                    <p key={p.id} className="text-xs text-slate-400">
                      {p.criado_em} · {FORMAS_RECEBIMENTO[p.forma as FormaRecebimento] || p.forma} · {moeda(p.valor)}
                      {p.autorizado_por && <span className="font-medium text-slate-300"> · Autorizado por {p.autorizado_por}</span>}
                      {p.payment_id && <span className="text-slate-500"> · Point #{p.payment_id}</span>}
                    </p>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {detalheCompra && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-[60] p-3" onClick={() => setDetalheCompra(null)}>
          <div className="bg-slate-900 rounded-2xl w-full max-w-lg border border-slate-800 shadow-2xl max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 p-4 border-b border-slate-800">
              <div className="min-w-0">
                <h2 className="text-white font-bold text-sm sm:text-base">Compra #{detalheCompra.venda_id}</h2>
                <p className="text-xs text-slate-400 truncate">
                  {detalheCompra.cliente_nome || "Sem cliente"}
                  {detalheCompra.criado_em ? ` · ${new Date(detalheCompra.criado_em).toLocaleString("pt-BR", { timeZone: "America/Cuiaba" })}` : ""}
                </p>
              </div>
              <button onClick={() => setDetalheCompra(null)} className="text-slate-400 hover:text-white text-xl leading-none px-1">✕</button>
            </div>
            <div className="p-4 overflow-y-auto space-y-1">
              {(detalheCompra.itens || []).map((item, indice) => (
                <div key={`${item.produto_id}-${indice}`} className="flex justify-between gap-2 text-xs sm:text-sm">
                  <span className="text-slate-300 min-w-0 truncate">
                    <span className="text-slate-500">{Number(item.quantidade || 0)}×</span> {item.nome_produto}
                    {item.unidade_venda ? <span className="text-slate-500"> {item.unidade_venda}</span> : null}
                  </span>
                  <span className="text-slate-400 shrink-0">{moeda(item.subtotal)}</span>
                </div>
              ))}
              {!(detalheCompra.itens || []).length && <p className="text-xs text-slate-500">Venda sem itens registrados.</p>}
              <div className="flex justify-between border-t border-slate-800 pt-2 mt-2 text-sm">
                <span className="text-slate-400">Total da venda</span>
                <span className="text-brand-400 font-semibold">{moeda(detalheCompra.valor_total)}</span>
              </div>
            </div>
            <div className="p-3 border-t border-slate-800 flex gap-2">
              {detalheCompra.cliente_id && (
                <button
                  onClick={() => {
                    const id = detalheCompra.cliente_id as number;
                    const nome = detalheCompra.cliente_nome || "Cliente";
                    setDetalheCompra(null);
                    setExtratoDe({ id, nome });
                  }}
                  className="flex-1 px-3 py-2 rounded-lg text-xs font-medium bg-brand-600 hover:bg-brand-500 text-white active:scale-95"
                >
                  Extrato completo
                </button>
              )}
              <button onClick={() => setDetalheCompra(null)} className="flex-1 px-3 py-2 rounded-lg text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 active:scale-95">
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {extratoDe && (
        <ExtratoClienteModal clienteId={extratoDe.id} clienteNome={extratoDe.nome} onFechar={() => setExtratoDe(null)} />
      )}

      {configurandoSenha && statusSenha && (
        <ConfigurarSenhaRecebimentos status={statusSenha} onFechar={() => setConfigurandoSenha(false)}
          onConcluido={(status) => {
            setStatusSenha(status);
            setConfigurandoSenha(false);
            setMsg({ tipo: "ok", texto: "Senhas de recebimentos ativas." });
          }} />
      )}
      {recebendo && <ReceberFiadoModal conta={recebendo} exigeSenha={statusSenha?.protegido ?? true} pixSalvo={pixSalvo} onFechar={() => { setRecebendo(null); void carregar(); }} onConcluido={pagamentoConcluido} />}
      {acertando && (
        <AcertarClienteModal
          cliente={{ id: acertando.id, nome: acertando.nome }}
          contas={acertando.contas}
          mesInicial={mes}
          exigeSenha={statusSenha?.protegido ?? true}
          onFechar={() => setAcertando(null)}
          onConcluido={() => void carregar()}
        />
      )}
      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => setShowModal(false)}>
          <div className="modal-panel bg-slate-900 rounded-2xl p-4 sm:p-6 w-full max-w-md border border-slate-800 shadow-2xl mx-2 sm:mx-0" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-base sm:text-lg font-bold text-white mb-4">Nova Conta a Receber</h2>
            <div className="space-y-3">
              <select
                value={formClienteId}
                onChange={(e) => setFormClienteId(e.target.value ? parseInt(e.target.value) : "")}
                className="w-full px-3 py-2.5 bg-slate-800 text-white rounded-lg border border-slate-700 focus:border-brand-500 outline-none text-sm"
              >
                <option value="">Sem cliente (avulso)</option>
                {clientes.map((cl) => (
                  <option key={cl.id} value={cl.id}>{cl.nome}</option>
                ))}
              </select>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Valor *"
                value={formValor}
                onChange={(e) => setFormValor(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-800 text-white rounded-lg border border-slate-700 focus:border-brand-500 outline-none text-sm"
              />
              <CampoData
                rotulo="Vencimento (opcional)"
                valor={formVencimento}
                onChange={setFormVencimento}
                campoRef={vencimentoRef}
              />
              <input
                placeholder="Observação"
                value={formObs}
                onChange={(e) => setFormObs(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-800 text-white rounded-lg border border-slate-700 focus:border-brand-500 outline-none text-sm"
              />
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => { setShowModal(false); resetForm(); }} className="flex-1 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-sm font-medium transition-colors active:scale-95">
                Cancelar
              </button>
              <button onClick={handleCriar} className="flex-1 px-4 py-2.5 bg-brand-600 hover:bg-brand-500 text-white rounded-lg text-sm font-medium transition-colors active:scale-95">
                Criar Conta
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
