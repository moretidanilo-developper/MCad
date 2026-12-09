import Link from "next/link";
import { exigirEquipe } from "@/lib/auth";
import { TODAS_PERMISSOES } from "@/lib/permissoes";
import { Titulo } from "@/components/ui";
import { AbasEquipe } from "../abas";

export const instant = false;

export default async function Perfis() {
  const { supabase, entidade } = await exigirEquipe("equipe.gerir");
  const [{ data: perfis }, { data: membros }] = await Promise.all([
    supabase.from("perfis_acesso").select("id, nome, descricao, administrador, permissoes").eq("entidade_id", entidade.id).order("nome"),
    supabase.from("membros_equipe").select("perfil_id, ativo").eq("entidade_id", entidade.id),
  ]);
  const usuarios = (id: string) => (membros ?? []).filter((m) => m.perfil_id === id && m.ativo).length;

  return (
    <>
      <Titulo acoes={<Link href="/painel/equipe/perfis/novo" className="btn-primario">Novo perfil</Link>}>Usuários e perfis</Titulo>
      <AbasEquipe atual="perfis" />
      <p className="mb-4 text-sm text-slate-600">
        Cada perfil define o que os usuários podem ver e fazer em cada área. Edite os perfis prontos ou crie novos para casos específicos.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {(perfis ?? []).map((p) => (
          <Link key={p.id} href={`/painel/equipe/perfis/${p.id}`} className="cartao block hover:border-marca-600">
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-semibold">{p.nome}</h2>
              {p.administrador && <span className="rounded bg-marca-100 px-1.5 py-0.5 text-xs text-marca-700">acesso total</span>}
            </div>
            {p.descricao && <p className="mt-1 text-sm text-slate-600">{p.descricao}</p>}
            <p className="mt-3 text-xs text-slate-500">
              {usuarios(p.id)} usuário(s) ativo(s) · {p.administrador ? TODAS_PERMISSOES.length : p.permissoes.length} de {TODAS_PERMISSOES.length} permissões
            </p>
          </Link>
        ))}
      </div>
    </>
  );
}
