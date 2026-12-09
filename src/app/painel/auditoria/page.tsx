import Link from "next/link";
import { exigirEquipe } from "@/lib/auth";
import { dataHora } from "@/lib/format";
import { Titulo } from "@/components/ui";

export const instant = false;

const ACOES: Record<string, string> = {
  insert: "Criou", update: "Alterou", delete: "Excluiu", visualizacao: "Visualizou", exportacao: "Exportou",
};

export default async function Auditoria({ searchParams }: PageProps<"/painel/auditoria">) {
  const { supabase, entidade } = await exigirEquipe("auditoria.ver");
  const { acao } = (await searchParams) as { acao?: string };
  let q = supabase.from("auditoria").select("*").eq("entidade_id", entidade.id);
  if (acao && ACOES[acao]) q = q.eq("acao", acao);
  const [{ data: registros }, { data: membros }] = await Promise.all([
    q.order("criado_em", { ascending: false }).limit(300),
    supabase.from("membros_equipe").select("user_id, nome").eq("entidade_id", entidade.id),
  ]);
  const quem = new Map((membros ?? []).map((m) => [m.user_id, m.nome]));

  return (
    <>
      <Titulo>Auditoria</Titulo>
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <Link href="/painel/auditoria" className="btn-secundario py-1">Tudo</Link>
        {Object.entries(ACOES).map(([k, v]) => <Link key={k} href={`?acao=${k}`} className="btn-secundario py-1">{v}</Link>)}
      </div>
      <div className="cartao overflow-x-auto p-0">
        <table className="tabela">
          <thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Onde</th><th>Detalhes</th></tr></thead>
          <tbody>
            {(registros ?? []).map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{dataHora(r.criado_em)}</td>
                <td>{r.user_id ? quem.get(r.user_id) ?? "Associado (portal)" : "Sistema"}</td>
                <td>{ACOES[r.acao] ?? r.acao}</td>
                <td>
                  {r.tabela === "associados" && r.registro_id ? <Link className="link" href={`/painel/associados/${r.registro_id}`}>{r.tabela}</Link> : r.tabela}
                </td>
                <td className="max-w-md truncate font-mono text-xs text-slate-500" title={r.detalhes ? JSON.stringify(r.detalhes) : ""}>
                  {r.detalhes ? Object.keys(r.detalhes).join(", ") : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-500">Mostrando os 300 registros mais recentes.</p>
    </>
  );
}
