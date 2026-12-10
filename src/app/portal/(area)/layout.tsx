import Link from "next/link";
import { exigirAssociado } from "@/lib/auth";
import { aceitarTermo } from "../actions";
import { caminho } from "@/lib/caminho";
import { aparenciaDe, atributosTema } from "@/lib/aparencia";


/** Casca do portal com menu e verificação do termo de privacidade. */
export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const { supabase, associado, entidade } = await exigirAssociado();

  const { data: termo } = await supabase
    .from("termos_privacidade").select("id, versao, texto").eq("entidade_id", entidade.id)
    .order("versao", { ascending: false }).limit(1).maybeSingle();
  let precisaAceitar = false;
  if (termo) {
    const { count } = await supabase.from("consentimentos").select("id", { count: "exact", head: true })
      .eq("associado_id", associado.id).eq("termo_id", termo.id);
    precisaAceitar = !count;
  }

  const links = [
    { href: "/portal", rotulo: "Carteirinha" },
    { href: "/portal/dados", rotulo: "Meus dados" },
    { href: "/portal/financeiro", rotulo: "Mensalidades" },
    { href: "/portal/privacidade", rotulo: "Privacidade" },
  ];

  const { logo } = aparenciaDe(entidade);
  return (
    <div {...atributosTema(entidade)} className="flex flex-1 flex-col bg-slate-50 text-slate-900">
      <header className="bg-marca-900 text-white print:hidden">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            {logo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="h-10 w-auto max-w-32 rounded bg-white p-1 object-contain" />
            )}
            <div>
            <p className="text-sm opacity-80">{entidade.sigla ?? entidade.nome}</p>
            <p className="font-semibold">Olá, {associado.nome.split(" ")[0]}</p>
            </div>
          </div>
          <form action={caminho("/sair?para=portal")} method="post"><button className="text-sm underline-offset-2 hover:underline">Sair</button></form>
        </div>
        {!precisaAceitar && (
          <nav className="mx-auto flex max-w-3xl gap-1 overflow-x-auto px-2" aria-label="Menu do portal">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="whitespace-nowrap rounded-t-md px-3 py-2 text-sm hover:bg-white/10">{l.rotulo}</Link>
            ))}
          </nav>
        )}
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        {precisaAceitar && termo ? (
          <div className="cartao space-y-4">
            <h1 className="text-xl font-semibold">Termo de privacidade</h1>
            <p className="text-sm text-slate-600">Antes de continuar, leia como o sindicato trata seus dados (versão {termo.versao}).</p>
            <div className="max-h-96 overflow-auto whitespace-pre-wrap rounded border border-slate-200 bg-slate-50 p-4 text-sm">{termo.texto}</div>
            <form action={aceitarTermo}>
              <input type="hidden" name="termo" value={termo.id} />
              <button className="btn-primario w-full sm:w-auto">Li e concordo</button>
            </form>
          </div>
        ) : (
          children
        )}
      </main>
    </div>
  );
}
