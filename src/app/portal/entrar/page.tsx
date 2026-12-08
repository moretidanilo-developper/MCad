import type { Metadata } from "next";
import { Suspense } from "react";
import { FormPortal } from "./form-portal";
import { Aviso } from "@/components/ui";
import { EntrarDemo } from "@/components/entrar-demo";

export const metadata: Metadata = { title: "Portal do associado" };

async function Erro({ searchParams }: { searchParams: PageProps<"/portal/entrar">["searchParams"] }) {
  const { erro } = await searchParams;
  if (erro !== "sem-cadastro") return null;
  return <Aviso tipo="erro">Não encontramos um cadastro ligado a este e-mail. Procure a secretaria do sindicato.</Aviso>;
}

export default function EntrarPortal({ searchParams }: PageProps<"/portal/entrar">) {
  return (
    <main className="mx-auto w-full max-w-sm flex-1 px-6 py-16">
      <h1 className="text-2xl font-semibold">Portal do associado</h1>
      <p className="mb-6 mt-1 text-sm text-slate-600">Digite seu CPF. Enviaremos um código de acesso para o e-mail cadastrado no sindicato.</p>
      <div className="mb-4"><Suspense><Erro searchParams={searchParams} /></Suspense></div>
      <EntrarDemo area="portal" />
      <FormPortal />
    </main>
  );
}
