import { entrarDemo } from "@/app/entrar/demo";
import { MODO_DEMO } from "@/lib/demo/modo";

const PERFIS = {
  equipe: [
    ["admin", "Administrador"],
    ["secretaria", "Secretaria"],
    ["financeiro", "Financeiro"],
    ["diretoria", "Diretoria"],
    ["atendimento", "Atendimento (só consulta)"],
    ["plataforma", "Administração da plataforma (superadmin)"],
  ],
  portal: [["associado", "João (associado de exemplo)"]],
} as const;

export function EntrarDemo({ area }: { area: "equipe" | "portal" }) {
  if (!MODO_DEMO) return null;
  return (
    <div className="mb-6 rounded-lg border-2 border-dashed border-amber-300 bg-amber-50 p-4">
      <p className="mb-3 text-sm font-medium text-amber-900">Demonstração: entre direto com um perfil de exemplo</p>
      <form action={entrarDemo} className="grid grid-cols-2 gap-2">
        {PERFIS[area].map(([valor, rotulo]) => (
          <button key={valor} name="perfil" value={valor} className={`btn-secundario ${area === "portal" || valor === "atendimento" || valor === "plataforma" ? "col-span-2" : ""}`}>
            {rotulo}
          </button>
        ))}
      </form>
    </div>
  );
}

export function FaixaDemo() {
  if (!MODO_DEMO) return null;
  return (
    <div className="bg-amber-400 px-4 py-1 text-center print:hidden text-xs font-medium text-amber-950">
      Modo demonstração: dados fictícios, nada é salvo de verdade.
    </div>
  );
}
