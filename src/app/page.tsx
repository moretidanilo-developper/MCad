import Link from "next/link";

export default function Inicio() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 py-16">
      <h1 className="text-3xl font-semibold">Mcad</h1>
      <p className="text-lg text-slate-700">Gestão de associados</p>
      <p className="mt-2 text-slate-600">Escolha como você quer entrar.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Link href="/portal/entrar" className="cartao block hover:border-marca-600">
          <h2 className="text-lg font-semibold">Sou associado</h2>
          <p className="mt-1 text-sm text-slate-600">Atualize seus dados, veja sua carteirinha e suas mensalidades.</p>
        </Link>
        <Link href="/entrar" className="cartao block hover:border-marca-600">
          <h2 className="text-lg font-semibold">Equipe do sindicato</h2>
          <p className="mt-1 text-sm text-slate-600">Acesso da secretaria, financeiro, diretoria e administração.</p>
        </Link>
      </div>
    </main>
  );
}
