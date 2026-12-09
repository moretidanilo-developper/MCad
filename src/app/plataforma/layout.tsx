import Link from "next/link";
import { exigirSuperadmin } from "@/lib/auth";
import { caminho } from "@/lib/caminho";

export const instant = false;

export default async function PlataformaLayout({ children }: LayoutProps<"/plataforma">) {
  const { nome } = await exigirSuperadmin();
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-slate-800 bg-slate-900 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div>
            <p className="font-semibold">Mcad · Administração da plataforma</p>
            <p className="text-xs text-slate-300">{nome}</p>
          </div>
          <form action={caminho("/sair")} method="post">
            <button className="rounded-md border border-slate-600 px-3 py-1.5 text-sm hover:bg-slate-800">Sair</button>
          </form>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 px-6" aria-label="Menu da plataforma">
          <Link href="/plataforma" className="rounded-t-md px-3 py-2 text-sm text-slate-200 hover:bg-slate-800">Clientes</Link>
          <Link href="/plataforma/clientes/novo" className="rounded-t-md px-3 py-2 text-sm text-slate-200 hover:bg-slate-800">Novo cliente</Link>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">{children}</main>
    </div>
  );
}
