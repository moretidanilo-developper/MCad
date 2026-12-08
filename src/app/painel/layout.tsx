import Link from "next/link";
import { exigirEquipe, pode } from "@/lib/auth";
import { ROTULO_PAPEL } from "@/lib/tipos";

// Área autenticada: não há casca estática útil antes de saber quem é o usuário.
export const instant = false;

export default async function PainelLayout({ children }: LayoutProps<"/painel">) {
  const { membro, entidade } = await exigirEquipe();
  const p = membro.papel;
  const links = [
    { href: "/painel", rotulo: "Início", ok: true },
    { href: "/painel/associados", rotulo: "Associados", ok: true },
    { href: "/painel/solicitacoes", rotulo: "Solicitações", ok: pode.editarCadastro(p) },
    { href: "/painel/mensalidades", rotulo: "Mensalidades", ok: pode.verFinanceiro(p) },
    { href: "/painel/equipe", rotulo: "Equipe e configurações", ok: pode.admin(p) },
    { href: "/painel/auditoria", rotulo: "Auditoria", ok: pode.admin(p) },
  ].filter((l) => l.ok);

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div>
            <p className="font-semibold">{entidade.sigla ?? entidade.nome}</p>
            <p className="text-xs text-slate-500">{membro.nome} · {ROTULO_PAPEL[p]}</p>
          </div>
          <form action="/sair" method="post">
            <button className="btn-secundario">Sair</button>
          </form>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-6" aria-label="Menu principal">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="whitespace-nowrap rounded-t-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">
              {l.rotulo}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">{children}</main>
    </div>
  );
}
