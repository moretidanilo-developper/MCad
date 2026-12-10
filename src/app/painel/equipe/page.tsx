import { exigirEquipe } from "@/lib/auth";
import { Titulo } from "@/components/ui";
import { AbasEquipe } from "./abas";
import { BotaoAtivo, BotaoNovaSenha, FormConvite, SeletorPerfil } from "./cliente";


export default async function Usuarios() {
  const { supabase, entidade, membro, perfil: meu } = await exigirEquipe("equipe.gerir");
  const [{ data: membros }, { data: perfisDb }] = await Promise.all([
    supabase.from("membros_equipe").select("id, nome, email, ativo, perfil_id").eq("entidade_id", entidade.id).order("nome"),
    supabase.from("perfis_acesso").select("id, nome, administrador").eq("entidade_id", entidade.id).order("nome"),
  ]);
  const todos = perfisDb ?? [];
  // Quem não é administrador não pode conceder perfil de administrador
  const concediveis = meu.administrador ? todos : todos.filter((p) => !p.administrador);
  const nomePerfil = new Map(todos.map((p) => [p.id, p]));

  return (
    <>
      <Titulo>Usuários e perfis</Titulo>
      <AbasEquipe atual="usuarios" />
      <section className="cartao mb-6">
        <h2 className="mb-1 font-semibold">Novo usuário</h2>
        <p className="mb-4 text-sm text-slate-600">
          O sistema gera uma senha provisória para você repassar. No primeiro acesso, a pessoa cria a própria senha e configura a verificação em duas etapas. O perfil define o que ela pode ver e fazer.
        </p>
        <FormConvite perfis={concediveis} />
      </section>
      <div className="cartao overflow-x-auto p-0">
        <table className="tabela">
          <thead><tr><th>Nome</th><th>E-mail</th><th>Perfil de acesso</th><th>Situação</th><th /></tr></thead>
          <tbody>
            {(membros ?? []).map((m) => {
              const p = nomePerfil.get(m.perfil_id);
              const travado = m.id === membro.id || (p?.administrador && !meu.administrador);
              return (
                <tr key={m.id}>
                  <td className="font-medium">{m.nome}{m.id === membro.id && <span className="ml-2 text-xs text-slate-500">(você)</span>}</td>
                  <td className="text-slate-600">{m.email ?? "—"}</td>
                  <td>
                    {travado ? (
                      <span>{p?.nome}{p?.administrador && <span className="ml-2 rounded bg-marca-100 px-1.5 py-0.5 text-xs text-marca-700">admin</span>}</span>
                    ) : (
                      <SeletorPerfil id={m.id} atual={m.perfil_id} perfis={concediveis} nome={m.nome} />
                    )}
                  </td>
                  <td>{m.ativo ? "Ativo" : <span className="text-slate-500">Bloqueado</span>}</td>
                  <td className="space-y-1">{!travado && <><BotaoAtivo id={m.id} ativo={m.ativo} />{m.ativo && <BotaoNovaSenha id={m.id} nome={m.nome} />}</>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
