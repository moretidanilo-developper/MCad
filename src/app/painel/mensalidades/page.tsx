import Link from "next/link";
import { buscarTodos } from "@/lib/planilha";
import { exigirEquipe } from "@/lib/auth";
import { brl, competencia as fmtComp, data } from "@/lib/format";
import type { Mensalidade, StatusFiliacao } from "@/lib/tipos";
import { SeloMensalidade, SeloStatus, Titulo } from "@/components/ui";
import { mudarSituacaoMensalidade } from "./actions";
import { BotaoBaixa, FormGerar, FormInadimplencia } from "./cliente";
import { caminho } from "@/lib/caminho";

export const instant = false;

type Linha = Mensalidade & { associados: { id: string; nome: string; numero: number; status: StatusFiliacao } };

export default async function Mensalidades({ searchParams }: PageProps<"/painel/mensalidades">) {
  const { supabase, entidade, pode } = await exigirEquipe("mensalidades.ver");
  const sp = (await searchParams) as Record<string, string | undefined>;
  const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const filtro = sp.filtro ?? (sp.associado ? "todas" : "competencia");
  const comp = /^\d{4}-\d{2}$/.test(sp.competencia ?? "") ? sp.competencia! : hoje.slice(0, 7);
  const gerar = pode("mensalidades.gerar");
  const gerir = pode("mensalidades.baixar");
  const inadimplencia = pode("situacao.alterar");

  const consulta = (de: number, ate: number) => {
    let q = supabase
      .from("mensalidades")
      .select("*, associados!inner(id, nome, numero, status)")
      .eq("entidade_id", entidade.id);
    if (sp.associado) q = q.eq("associado_id", sp.associado);
    if (filtro === "competencia") q = q.eq("competencia", `${comp}-01`);
    if (filtro === "vencidas") q = q.eq("status", "aberta").lt("vencimento", hoje);
    if (filtro === "abertas") q = q.eq("status", "aberta");
    return q.order("vencimento", { ascending: filtro !== "competencia" }).order("id").range(de, ate) as unknown as PromiseLike<{ data: Linha[] | null }>;
  };
  const dados = await buscarTodos<Linha>(consulta);
  const lista = ((dados ?? []) as Linha[]).sort((a, b) =>
    filtro === "competencia" ? a.associados.nome.localeCompare(b.associados.nome) : 0,
  );

  const total = (s: string) => lista.filter((m) => m.status === s).reduce((t, m) => t + Number(s === "paga" ? m.valor_pago ?? m.valor : m.valor), 0);
  const params = new URLSearchParams({ filtro, competencia: comp, ...(sp.associado ? { associado: sp.associado } : {}) });

  const aba = (f: string, rotulo: string) => (
    <Link
      href={`?filtro=${f}&competencia=${comp}`}
      className={`rounded-md px-3 py-1.5 text-sm ${filtro === f ? "bg-marca-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-300"}`}
    >
      {rotulo}
    </Link>
  );

  return (
    <>
      <Titulo acoes={pode("mensalidades.exportar") && <a className="btn-secundario" href={caminho(`/painel/mensalidades/exportar?${params}`)}>Exportar planilha</a>}>Mensalidades</Titulo>
      <div className="grid gap-6 lg:grid-cols-4">
        <div className="space-y-4 lg:col-span-3">
          <div className="flex flex-wrap items-center gap-2">
            {aba("competencia", "Por competência")}
            {aba("vencidas", "Vencidas")}
            {aba("abertas", "Em aberto")}
            {filtro === "competencia" && (
              <form className="ml-auto flex gap-2">
                <input type="hidden" name="filtro" value="competencia" />
                <input type="month" name="competencia" defaultValue={comp} className="campo py-1.5" aria-label="Competência" />
                <button className="btn-secundario py-1.5">Ver</button>
              </form>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="cartao py-3"><p className="text-xs text-slate-500">Recebido</p><p className="text-lg font-semibold">{brl(total("paga"))}</p></div>
            <div className="cartao py-3"><p className="text-xs text-slate-500">Em aberto</p><p className="text-lg font-semibold">{brl(total("aberta"))}</p></div>
            <div className="cartao py-3"><p className="text-xs text-slate-500">Lançamentos</p><p className="text-lg font-semibold">{lista.length}</p></div>
          </div>
          <div className="cartao overflow-x-auto p-0">
            <table className="tabela">
              <thead><tr><th>Associado</th><th>Competência</th><th>Vencimento</th><th>Valor</th><th>Situação</th><th>Pagamento</th>{gerir && <th />}</tr></thead>
              <tbody>
                {lista.slice(0, 1000).map((m) => (
                  <tr key={m.id}>
                    <td>
                      <Link className="link" href={`/painel/associados/${m.associados.id}`}>{m.associados.nome}</Link>{" "}
                      {m.associados.status !== "ativo" && <SeloStatus status={m.associados.status} />}
                    </td>
                    <td>{fmtComp(m.competencia)}</td>
                    <td>{data(m.vencimento)}</td>
                    <td className="tabular-nums">{brl(m.valor)}</td>
                    <td><SeloMensalidade status={m.status} vencida={m.vencimento < hoje} /></td>
                    <td className="text-xs text-slate-600">{m.status === "paga" ? `${data(m.pago_em)} · ${brl(m.valor_pago)} · ${m.forma_pagamento ?? ""}` : "—"}</td>
                    {gerir && (
                      <td className="whitespace-nowrap">
                        {m.status === "aberta" ? (
                          <div className="flex items-center gap-3">
                            <BotaoBaixa id={m.id} valor={Number(m.valor)} />
                            <form action={mudarSituacaoMensalidade}>
                              <input type="hidden" name="id" value={m.id} /><input type="hidden" name="acao" value="cancelar" />
                              <button className="text-xs text-slate-500 hover:underline">Cancelar</button>
                            </form>
                          </div>
                        ) : (
                          <form action={mudarSituacaoMensalidade}>
                            <input type="hidden" name="id" value={m.id} /><input type="hidden" name="acao" value="reabrir" />
                            <button className="text-xs text-slate-500 hover:underline">Reabrir</button>
                          </form>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
                {lista.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-slate-500">Nenhuma mensalidade aqui.</td></tr>}
                {lista.length > 1000 && <tr><td colSpan={7} className="py-4 text-center text-sm text-slate-500">Mostrando 1.000 de {lista.length.toLocaleString("pt-BR")} lançamentos. Os totais acima consideram todos. Use Exportar para ver a lista completa.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
        {(gerar || inadimplencia) && (
          <aside className="space-y-4">
            {gerar && (
              <div className="cartao space-y-2">
                <h2 className="font-semibold">Gerar cobrança</h2>
                <p className="text-xs text-slate-500">
                  Cria uma mensalidade para cada associado ativo ou inadimplente não isento, com vencimento no dia {entidade.dia_vencimento}. Pode
                  rodar de novo sem duplicar.
                </p>
                <FormGerar competencia={comp} />
              </div>
            )}
            {inadimplencia && <div className="cartao"><FormInadimplencia meses={entidade.meses_para_inadimplencia} /></div>}
          </aside>
        )}
      </div>
    </>
  );
}
