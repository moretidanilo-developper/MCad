import Link from "next/link";

export function AbasEquipe({ atual }: { atual: "usuarios" | "perfis" }) {
  const aba = (id: string, href: string, rotulo: string) => (
    <Link
      href={href}
      className={`border-b-2 px-4 py-2 text-sm ${atual === id ? "border-marca-600 font-medium text-marca-700" : "border-transparent text-slate-600 hover:text-slate-900"}`}
    >
      {rotulo}
    </Link>
  );
  return (
    <nav className="mb-6 flex gap-2 border-b border-slate-200" aria-label="Usuários e perfis">
      {aba("usuarios", "/painel/equipe", "Usuários")}
      {aba("perfis", "/painel/equipe/perfis", "Perfis de acesso")}
    </nav>
  );
}
