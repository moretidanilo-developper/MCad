import Link from "next/link";
import QRCode from "qrcode";
import { exigirEquipe } from "@/lib/auth";
import { urlPublica } from "@/lib/qr";
import { formatarCpf, somenteDigitos } from "@/lib/cpf";
import { data as fmtData } from "@/lib/format";
import { SeloStatus, Titulo } from "@/components/ui";
import type { Associado } from "@/lib/tipos";
import { CopiarLink } from "./cliente";

const POR_PAGINA = 50;
const FILTROS = { todas: "Todas", validas: "Emitidas e válidas", pendentes: "Não emitidas", vencidas: "Vencidas" } as const;

export default async function Credenciais({ searchParams }: PageProps<"/painel/credenciais">) {
  const { supabase, entidade } = await exigirEquipe("associados.ver");
  const f = await searchParams;
  const q = typeof f.q === "string" ? f.q.trim() : "";
  const filtro = (typeof f.f === "string" && f.f in FILTROS ? f.f : "todas") as keyof typeof FILTROS;
  const pagina = Math.max(1, Number(f.pagina ?? 1));
  const hoje = new Date().toISOString().slice(0, 10);

  const link = await urlPublica(`/portal/entrar?e=${entidade.id}`);
  const qrSvg = await QRCode.toString(link, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  const textoWhats = encodeURIComponent(`Gere sua credencial de associado do ${entidade.sigla ?? entidade.nome}: entre com seu CPF e data de nascimento em ${link}`);

  let consulta = supabase
    .from("associados")
    .select("id, numero, nome, cpf, status, carteirinha_validade, carteirinha_emitida_em", { count: "exact" })
    .eq("entidade_id", entidade.id)
    .is("anonimizado_em", null);
  if (q) {
    const d = somenteDigitos(q);
    consulta = d.length === 11 ? consulta.eq("cpf", d) : /^\d{1,9}$/.test(q) ? consulta.eq("numero", q) : consulta.ilike("nome", `%${q}%`);
  }
  if (filtro === "pendentes") consulta = consulta.is("carteirinha_emitida_em", null);
  if (filtro === "validas") consulta = consulta.not("carteirinha_emitida_em", "is", null).gte("carteirinha_validade", hoje);
  if (filtro === "vencidas") consulta = consulta.not("carteirinha_emitida_em", "is", null).lt("carteirinha_validade", hoje);
  const { data, count } = await consulta.order("nome").range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1);
  const lista = (data ?? []) as Pick<Associado, "id" | "numero" | "nome" | "cpf" | "status" | "carteirinha_validade" | "carteirinha_emitida_em">[];
  const totalPaginas = Math.max(1, Math.ceil((count ?? 0) / POR_PAGINA));
  const qs = (extra: Record<string, string | number>) =>
    "?" + new URLSearchParams({ ...(q ? { q } : {}), f: filtro, pagina: String(pagina), ...Object.fromEntries(Object.entries(extra).map(([k, v]) => [k, String(v)])) }).toString();

  return (
    <>
      <Titulo acoes={<Link href="/painel/cartaz" className="btn-secundario">Cartaz com QR Code</Link>}>Credenciais</Titulo>

      <section className="cartao mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="w-32 shrink-0 [&_svg]:h-auto [&_svg]:w-full" role="img" aria-label="QR Code do link do associado" dangerouslySetInnerHTML={{ __html: qrSvg }} />
        <div className="min-w-0 flex-1 space-y-2">
          <h2 className="font-semibold">Link para o associado gerar a própria credencial</h2>
          <p className="text-sm text-slate-600">
            O associado abre o link (ou lê o QR Code), entra com CPF e data de nascimento, confere os dados, envia a foto e gera a credencial.
          </p>
          <p className="break-all rounded bg-slate-100 px-3 py-2 font-mono text-sm">{link}</p>
          <div className="flex flex-wrap gap-2">
            <CopiarLink url={link} />
            <a className="btn-secundario" href={`https://wa.me/?text=${textoWhats}`} target="_blank" rel="noopener noreferrer">Compartilhar no WhatsApp</a>
          </div>
        </div>
      </section>

      <form className="cartao mb-4 grid gap-3 sm:grid-cols-4" role="search">
        <input name="q" defaultValue={q} placeholder="Nome, CPF ou ID" aria-label="Nome, CPF ou ID" className="campo sm:col-span-2" />
        <select name="f" defaultValue={filtro} aria-label="Situação da credencial" className="campo">
          {Object.entries(FILTROS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn-primario">Filtrar</button>
      </form>

      <div className="cartao overflow-x-auto p-0">
        <table className="tabela">
          <thead><tr><th>ID</th><th>Nome</th><th>CPF</th><th>Situação</th><th>Credencial</th><th /></tr></thead>
          <tbody>
            {lista.map((a) => {
              const emitida = !!a.carteirinha_emitida_em;
              const vencida = emitida && !!a.carteirinha_validade && a.carteirinha_validade < hoje;
              return (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="tabular-nums text-slate-600">{a.numero}</td>
                  <td className="font-medium">{a.nome}</td>
                  <td className="whitespace-nowrap tabular-nums">{formatarCpf(a.cpf)}</td>
                  <td><SeloStatus status={a.status} /></td>
                  <td className="whitespace-nowrap text-sm">
                    {!emitida ? <span className="text-slate-500">Não emitida</span>
                      : vencida ? <span className="text-red-700">Vencida em {fmtData(a.carteirinha_validade)}</span>
                      : <span className="text-green-700">Válida até {fmtData(a.carteirinha_validade)}</span>}
                  </td>
                  <td><Link href={`/painel/credenciais/${a.id}`} className="link text-sm">{emitida && !vencida ? "Ver e imprimir" : "Emitir"}</Link></td>
                </tr>
              );
            })}
            {lista.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-slate-500">Nenhum associado encontrado.</td></tr>}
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
