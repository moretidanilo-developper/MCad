import Link from "next/link";
import { exigirEquipe } from "@/lib/auth";
import type { Permissao } from "@/lib/permissoes";
import { Titulo } from "@/components/ui";
import { FormPerfil } from "../form-perfil";

export const instant = false;

export default async function NovoPerfil({ searchParams }: PageProps<"/painel/equipe/perfis/novo">) {
  const { supabase, entidade, perfil: meu } = await exigirEquipe("equipe.gerir");
  const { copiar } = (await searchParams) as { copiar?: string };
  const { data: perfis } = await supabase.from("perfis_acesso").select("id, nome, permissoes").eq("entidade_id", entidade.id).order("nome");
  const base = perfis?.find((p) => p.id === copiar);

  return (
    <>
      <Titulo acoes={<Link href="/painel/equipe/perfis" className="btn-secundario">Voltar</Link>}>Novo perfil de acesso</Titulo>
      <form className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-slate-600">Começar a partir de:</span>
        <select name="copiar" defaultValue={copiar ?? ""} className="campo w-56 py-1.5" aria-label="Copiar permissões de">
          <option value="">Perfil vazio</option>
          {(perfis ?? []).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
        <button className="btn-secundario py-1.5">Usar</button>
      </form>
      <FormPerfil
        key={copiar ?? "vazio"}
        podeAdmin={meu.administrador}
        perfil={{ nome: base ? `${base.nome} (cópia)` : "", descricao: null, administrador: false, permissoes: (base?.permissoes ?? []) as Permissao[] }}
      />
    </>
  );
}
