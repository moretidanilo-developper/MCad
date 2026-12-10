import Link from "next/link";
import { exigirEquipe } from "@/lib/auth";
import { caminho } from "@/lib/caminho";
import { voltarPlataforma } from "@/app/plataforma/actions";
import { aparenciaDe, atributosTema } from "@/lib/aparencia";

// Área autenticada: não há casca estática útil antes de saber quem é o usuário.

export default async function PainelLayout({ children }: LayoutProps<"/painel">) {
  const { membro, entidade, perfil, pode, plataforma } = await exigirEquipe();
  const links = [
    { href: "/painel", rotulo: "Início", ok: true },
    { href: "/painel/associados", rotulo: "Associados", ok: pode("associados.ver") },
    { href: "/painel/credenciais", rotulo: "Credenciais", ok: pode("associados.ver") },
    { href: "/painel/recadastramento", rotulo: "Recadastramento", ok: pode("associados.ver") },
    { href: "/painel/aniversarios", rotulo: "Aniversariantes", ok: pode("associados.ver") },
    { href: "/painel/solicitacoes", rotulo: "Solicitações", ok: pode("solicitacoes.ver") || pode("lgpd.tratar") },
    { href: "/painel/mensalidades", rotulo: "Mensalidades", ok: pode("mensalidades.ver") },
    { href: "/painel/equipe", rotulo: "Usuários e perfis", ok: pode("equipe.gerir") },
    { href: "/painel/configuracoes", rotulo: "Configurações", ok: pode("configuracoes.editar") },
    { href: "/painel/auditoria", rotulo: "Auditoria", ok: pode("auditoria.ver") },
  ].filter((l) => l.ok);
  const { logo } = aparenciaDe(entidade);

  return (
    <div {...atributosTema(entidade)} className="flex flex-1 flex-col bg-slate-50 text-slate-900">
      {plataforma && (
        <div className="bg-amber-100 px-6 py-2 print:hidden text-center text-sm text-amber-900">
          Você está no painel de <b>{entidade.nome}</b> como administração da plataforma. Tudo fica registrado na auditoria do cliente.{" "}
          <form action={voltarPlataforma} className="inline"><button className="font-semibold underline">Voltar à Plataforma</button></form>
        </div>
      )}
      <header className="print:hidden border-b border-slate-200 bg-[var(--cabecalho)] text-[var(--cabecalho-texto)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div className="flex items-center gap-3">
            {logo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt={`Logo ${entidade.sigla ?? entidade.nome}`} className="h-10 w-auto max-w-40 object-contain" />
            )}
            <div>
              <p className="font-semibold">{entidade.sigla ?? entidade.nome}</p>
              <p className="text-xs opacity-75">{membro.nome} · {perfil.nome}</p>
            </div>
          </div>
          <form action={caminho("/sair")} method="post">
            <button className="btn-secundario">Sair</button>
          </form>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-6" aria-label="Menu principal">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="whitespace-nowrap rounded-t-md px-3 py-2 text-sm opacity-90 hover:bg-current/10 hover:opacity-100">
              {l.rotulo}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8 print:p-0">{children}</main>
    </div>
  );
}
