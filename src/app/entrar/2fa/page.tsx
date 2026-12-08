import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DoisFatores } from "./dois-fatores";
import { MODO_DEMO } from "@/lib/demo/modo";

export const metadata: Metadata = { title: "Verificação em duas etapas" };

export default function Pagina2FA() {
  if (MODO_DEMO) redirect("/painel");
  return (
    <main className="mx-auto w-full max-w-sm flex-1 px-6 py-16">
      <h1 className="text-2xl font-semibold">Verificação em duas etapas</h1>
      <p className="mb-6 mt-1 text-sm text-slate-600">
        Obrigatória para a equipe, porque o sistema guarda dados de filiação sindical (dado sensível pela LGPD).
      </p>
      <DoisFatores />
    </main>
  );
}
