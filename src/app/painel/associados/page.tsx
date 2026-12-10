import Link from "next/link";
import { exigirEquipe } from "@/lib/auth";
import { formatarCpf } from "@/lib/cpf";
import { data as formatarData, telefone as formatarTelefone } from "@/lib/format";
import { aplicarFiltros, type Filtros } from "@/lib/filtros";
import { ROTULO_STATUS, STATUS_FILIACAO, type Associado } from "@/lib/tipos";
import { SeloStatus, Titulo } from "@/components/ui";
import { caminho } from "@/lib/caminho";

const POR_PAGINA = 50;

export default async function Associados({ searchParams }: PageProps<"/painel/associados">) {
  const { supabase, entidade, pode } = await exigirEquipe("associados.ver");
  const f = (await searchParams) as Filtros;
  const pagina = Math.max(1, Number(f.pagina ?? 1));

  const { data: empresas } = await supabase.from("empresas").select("id, nome").eq("entidade_id", entidade.id).order("nome");

  const base = supabase
    .from("associados")
    .select("id, numero, nome, cpf, data_nascimento, telefone, status, cidade, uf, empresas(nome)", { count: "exact" })
    .eq("entidade_id", entidade.id);
  const consulta = (aplicarFiltros(base as never, f) as typeof base)
    .order("nome")
    .range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1);
  const { data, count } = await consulta;
  const lista = (data ?? []) as unknown as (Pick<Associado, "id" | "numero" | "nome" | "cpf" | "data_nascimento" | "telefone" | "status" | "cidade" | "uf"> & {
    empresas: { nome: string } | null;
  })[];
  const totalPaginas = Math.max(1, Math.ceil((count ?? 0) / POR_PAGINA));
  const qs = (extra: Record<string, string | number>) =>
    "?" + new URLSearchParams({ ...(f as Record<string, string>), ...Object.fromEntries(Object.entries(extra).map(([k, v]) => [k, String(v)])) }).toString();

  return (
    <>
      <Titulo
        acoes={
          <>
            {pode("associados.exportar") && (
              <a href={caminho(`/painel/associados/exportar${qs({})}`)} className="btn-secundario">Exportar planilha</a>
            )}
            {pode("associados.importar") && (
              <Link href="/painel/associados/importar" className="btn-secundario">Importar planilha</Link>
            )}
            {pode("associados.criar") && <Link href="/painel/associados/novo" className="btn-primario">Novo associado</Link>}
          </>
        }
      >
        Associados
      </Titulo>

      <form className="cartao mb-4 grid gap-3 sm:grid-cols-5" role="search">
        <input name="q" defaultValue={f.q} placeholder="Nome, CPF ou ID" aria-label="Nome, CPF ou ID" className="campo sm:col-span-2" />
        <select name="status" defaultValue={f.status ?? ""} aria-label="Situação" className="campo">
          <option value="">Todas as situações</option>
          {STATUS_FILIACAO.map((s) => <option key={s} value={s}>{ROTULO_STATUS[s]}</option>)}
        </select>
        <select name="empresa" defaultValue={f.empresa ?? ""} aria-label="Empresa/Órgão" className="campo">
          <option value="">Todas as empresas/órgãos</option>
          {(empresas ?? []).map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
        </select>
        <div className="flex gap-2">
          <input name="cidade" defaultValue={f.cidade} placeholder="Cidade" aria-label="Cidade" className="campo" />
          <button className="btn-primario">Filtrar</button>
        </div>
      </form>

      <div className="cartao overflow-x-auto p-0">
        <table className="tabela">
          <thead>
            <tr><th>ID</th><th>Nome completo</th><th>Data de nascimento</th><th>CPF</th><th>Telefone</th><th>Empresa/Órgão</th><th>Cidade</th><th>UF</th><th>Situação</th></tr>
          </thead>
          <tbody>
            {lista.map((a) => (
              <tr key={a.id} className="hover:bg-slate-50">
                <td className="tabular-nums text-slate-600">{a.numero}</td>
                <td><Link href={`/painel/associados/${a.id}`} className="link font-medium">{a.nome}</Link></td>
                <td className="tabular-nums">{formatarData(a.data_nascimento)}</td>
                <td className="whitespace-nowrap tabular-nums">{formatarCpf(a.cpf)}</td>
                <td className="whitespace-nowrap tabular-nums">{formatarTelefone(a.telefone) || "—"}</td>
                <td>{a.empresas?.nome ?? "—"}</td>
                <td>{a.cidade ?? "—"}</td>
                <td>{a.uf ?? "—"}</td>
                <td><SeloStatus status={a.status} /></td>
              </tr>
            ))}
            {lista.length === 0 && (
              <tr><td colSpan={9} className="py-8 text-center text-slate-500">Nenhum associado encontrado.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
        <span>{count ?? 0} associado(s)</span>
        <span className="flex gap-2">
          {pagina > 1 && <Link className="btn-secundario" href={qs({ pagina: pagina - 1 })}>Anterior</Link>}
          <span className="self-center">Página {pagina} de {totalPaginas}</span>
          {pagina < totalPaginas && <Link className="btn-secundario" href={qs({ pagina: pagina + 1 })}>Próxima</Link>}
        </span>
      </div>
    </>
  );
}
