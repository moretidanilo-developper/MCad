import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirEquipe } from "@/lib/auth";
import type { Permissao } from "@/lib/permissoes";
import { Aviso, Titulo } from "@/components/ui";
import { excluirPerfil } from "../../actions";
import { FormPerfil } from "../form-perfil";

export const instant = false;

export default async function EditarPerfil({ params, searchParams }: PageProps<"/painel/equipe/perfis/[id]">) {
  const { id } = await params;
  const { salvo, erro } = (await searchParams) as { salvo?: string; erro?: string };
  const { supabase, perfil: meu } = await exigirEquipe("equipe.gerir");
  const { data: p } = await supabase.from("perfis_acesso").select("*").eq("id", id).maybeSingle();
  if (!p) notFound();
  const { data: usuarios } = await supabase.from("membros_equipe").select("id, nome, ativo").eq("perfil_id", id).order("nome");
  const bloqueado = p.administrador && !meu.administrador;

  return (
    <>
      <Titulo
        acoes={
          <>
            <Link href={`/painel/equipe/perfis/novo?copiar=${id}`} className="btn-secundario">Duplicar</Link>
            <Link href="/painel/equipe/perfis" className="btn-secundario">Voltar</Link>
          </>
        }
      >
        Perfil: {p.nome}
      </Titulo>
      <div className="mb-4 space-y-2">
        {salvo && <Aviso tipo="ok">Perfil criado. Agora você pode atribuí-lo a usuários.</Aviso>}
        {erro === "em-uso" && <Aviso tipo="erro">Este perfil tem usuários. Mude o perfil deles antes de excluir.</Aviso>}
        {bloqueado && <Aviso>Perfis de administrador só podem ser alterados por um administrador.</Aviso>}
      </div>
      <div className="grid gap-6 lg:grid-cols-4">
        <div className="lg:col-span-3">
          <FormPerfil
            bloqueado={bloqueado}
            podeAdmin={meu.administrador}
            perfil={{ id: p.id, nome: p.nome, descricao: p.descricao, administrador: p.administrador, permissoes: p.permissoes as Permissao[] }}
          />
        </div>
        <aside className="space-y-4">
          <section className="cartao">
            <h2 className="mb-2 font-semibold">Usuários com este perfil</h2>
            <ul className="space-y-1 text-sm">
              {(usuarios ?? []).map((u) => <li key={u.id}>{u.nome}{!u.ativo && <span className="text-slate-500"> (bloqueado)</span>}</li>)}
              {!usuarios?.length && <li className="text-slate-500">Nenhum.</li>}
            </ul>
          </section>
          {!p.administrador && !usuarios?.length && (
            <form action={excluirPerfil} className="cartao">
              <input type="hidden" name="id" value={p.id} />
              <button className="btn-perigo w-full">Excluir perfil</button>
            </form>
          )}
        </aside>
      </div>
    </>
  );
}
