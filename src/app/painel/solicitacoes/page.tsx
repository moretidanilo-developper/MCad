import Link from "next/link";
import { exigirEquipe } from "@/lib/auth";
import { data, dataHora } from "@/lib/format";
import { Titulo } from "@/components/ui";
import { responderPedidoLgpd, revisar } from "./actions";

export const instant = false;

const ROTULOS: Record<string, string> = {
  nome: "Nome", data_nascimento: "Data de nascimento", rg: "RG", empresa_id: "Empresa", empresa_nome: "Empresa (informada)",
  cargo: "Cargo", matricula: "Matrícula", data_admissao: "Data de admissão", base_territorial: "Base territorial",
};
const TIPOS_LGPD: Record<string, string> = { copia: "Cópia dos dados", exclusao: "Exclusão", anonimizacao: "Anonimização", outro: "Outro" };

export default async function Solicitacoes() {
  const { supabase, entidade, pode } = await exigirEquipe(["solicitacoes.ver", "lgpd.tratar"]);
  const aprovar = pode("solicitacoes.aprovar");
  const [{ data: pendentes }, { data: empresas }, lgpd] = await Promise.all([
    !pode("solicitacoes.ver") ? Promise.resolve({ data: null }) : supabase
      .from("solicitacoes_alteracao")
      .select("*, associados(id, nome, cargo, matricula, empresa_id, data_admissao, base_territorial, data_nascimento, rg)")
      .eq("entidade_id", entidade.id)
      .eq("status", "pendente")
      .order("criado_em"),
    supabase.from("empresas").select("id, nome").eq("entidade_id", entidade.id),
    pode("lgpd.tratar")
      ? supabase.from("solicitacoes_titular").select("*, associados(id, nome)").eq("entidade_id", entidade.id).eq("status", "pendente").order("criado_em")
      : Promise.resolve({ data: null }),
  ]);
  const nomeEmpresa = new Map((empresas ?? []).map((e) => [e.id, e.nome]));
  const mostrar = (campo: string, v: unknown) =>
    v == null || v === "" ? "—" : campo === "empresa_id" ? nomeEmpresa.get(String(v)) ?? "—" : campo.startsWith("data_") ? data(String(v)) : String(v);

  return (
    <>
      {pendentes && (
        <>
      <Titulo>Atualizações aguardando validação</Titulo>
      <p className="mb-4 text-sm text-slate-600">
        Contatos e endereço são atualizados direto pelo associado. Dados pessoais e profissionais passam por aqui antes de valer.
      </p>
      <div className="space-y-4">
        {(pendentes ?? []).map((s) => (
          <div key={s.id} className="cartao">
            <div className="mb-3 flex flex-wrap justify-between gap-2">
              <Link className="link font-medium" href={`/painel/associados/${s.associados.id}`}>{s.associados.nome}</Link>
              <span className="text-xs text-slate-500">Enviado em {dataHora(s.criado_em)}</span>
            </div>
            <table className="tabela mb-3">
              <thead><tr><th>Campo</th><th>Atual</th><th>Novo</th></tr></thead>
              <tbody>
                {Object.entries(s.campos as Record<string, unknown>).map(([k, v]) => (
                  <tr key={k}>
                    <td>{ROTULOS[k] ?? k}</td>
                    <td className="text-slate-500">{mostrar(k, (s.associados as Record<string, unknown>)[k])}</td>
                    <td className="font-medium">{mostrar(k, v)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {aprovar && <form action={revisar} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="id" value={s.id} />
              <input name="obs" placeholder="Observação (opcional)" className="campo max-w-xs py-1.5" aria-label="Observação" />
              <button name="decisao" value="aprovar" className="btn-primario py-1.5">Aprovar</button>
              <button name="decisao" value="rejeitar" className="btn-secundario py-1.5">Rejeitar</button>
            </form>}
          </div>
        ))}
        {(pendentes ?? []).length === 0 && <p className="cartao text-center text-sm text-slate-500">Nenhuma atualização pendente.</p>}
      </div>
        </>
      )}

      {lgpd.data && (
        <>
          <h2 className="mb-3 mt-10 text-lg font-semibold">Pedidos de titulares (LGPD)</h2>
          <div className="cartao overflow-x-auto p-0">
            <table className="tabela">
              <thead><tr><th>Associado</th><th>Pedido</th><th>Descrição</th><th>Recebido</th><th /></tr></thead>
              <tbody>
                {lgpd.data.map((p) => (
                  <tr key={p.id}>
                    <td><Link className="link" href={`/painel/associados/${p.associados.id}`}>{p.associados.nome}</Link></td>
                    <td>{TIPOS_LGPD[p.tipo]}</td>
                    <td className="max-w-xs text-slate-600">{p.descricao ?? "—"}</td>
                    <td>{dataHora(p.criado_em)}</td>
                    <td>
                      <form action={responderPedidoLgpd} className="flex gap-2">
                        <input type="hidden" name="id" value={p.id} />
                        <button name="decisao" value="aprovar" className="link text-sm">Atendido</button>
                        <button name="decisao" value="rejeitar" className="text-sm text-slate-500 hover:underline">Recusado</button>
                      </form>
                    </td>
                  </tr>
                ))}
                {lgpd.data.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-slate-500">Nenhum pedido pendente.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-500">A LGPD dá prazo de até 15 dias para responder pedidos de acesso completo.</p>
        </>
      )}
    </>
  );
}
