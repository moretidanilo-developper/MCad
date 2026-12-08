import { exigirEquipe } from "@/lib/auth";
import { dataHora } from "@/lib/format";
import { ROTULO_PAPEL, type Papel } from "@/lib/tipos";
import { Titulo } from "@/components/ui";
import { alterarMembro } from "./actions";
import { FormConfig, FormConvite, FormTermo } from "./cliente";

export const instant = false;

export default async function Equipe() {
  const { supabase, entidade, userId } = await exigirEquipe(["admin"]);
  const [{ data: membros }, { data: termo }] = await Promise.all([
    supabase.from("membros_equipe").select("*").eq("entidade_id", entidade.id).order("nome"),
    supabase.from("termos_privacidade").select("*").eq("entidade_id", entidade.id).order("versao", { ascending: false }).limit(1).maybeSingle(),
  ]);

  return (
    <>
      <Titulo>Equipe e configurações</Titulo>
      <section className="cartao mb-6">
        <h2 className="mb-1 font-semibold">Equipe</h2>
        <p className="mb-4 text-sm text-slate-600">A pessoa recebe um e-mail para criar a senha e configurar a verificação em duas etapas.</p>
        <FormConvite />
        <table className="tabela mt-6">
          <thead><tr><th>Nome</th><th>Perfil</th><th>Situação</th><th /></tr></thead>
          <tbody>
            {(membros ?? []).map((m) => (
              <tr key={m.id}>
                <td>{m.nome}</td>
                <td>
                  {m.user_id === userId ? ROTULO_PAPEL[m.papel as Papel] : (
                    <form action={alterarMembro} className="flex gap-2">
                      <input type="hidden" name="id" value={m.id} />
                      <select name="papel" defaultValue={m.papel} className="campo py-1" aria-label={`Perfil de ${m.nome}`}>
                        {(Object.keys(ROTULO_PAPEL) as Papel[]).map((p) => <option key={p} value={p}>{ROTULO_PAPEL[p]}</option>)}
                      </select>
                      <button className="link text-sm">Salvar</button>
                    </form>
                  )}
                </td>
                <td>{m.ativo ? "Ativo" : "Sem acesso"}</td>
                <td>
                  {m.user_id !== userId && (
                    <form action={alterarMembro}>
                      <input type="hidden" name="id" value={m.id} />
                      <input type="hidden" name="ativo" value={String(!m.ativo)} />
                      <button className="text-sm text-slate-600 hover:underline">{m.ativo ? "Remover acesso" : "Reativar"}</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="cartao mb-6">
        <h2 className="mb-4 font-semibold">Regras do sindicato</h2>
        <FormConfig e={entidade} />
      </section>

      <section className="cartao">
        <h2 className="mb-1 font-semibold">Termo de privacidade (LGPD)</h2>
        <p className="mb-4 text-sm text-slate-600">
          {termo ? `Versão ${termo.versao} publicada em ${dataHora(termo.publicado_em)}.` : "Nenhum termo publicado ainda."} Cada nova
          versão é mostrada ao associado no próximo acesso ao portal, e o aceite fica registrado.
        </p>
        <FormTermo atual={termo?.texto} />
      </section>
    </>
  );
}
