import type { Metadata } from "next";
import { FormSenha } from "./form-senha";

export const metadata: Metadata = { title: "Definir senha" };

export default function DefinirSenha() {
  return (
    <main className="mx-auto w-full max-w-sm flex-1 px-6 py-16">
      <h1 className="text-2xl font-semibold">Bem-vindo à equipe</h1>
      <p className="mb-6 mt-1 text-sm text-slate-600">Crie sua senha de acesso. Depois vamos configurar a verificação em duas etapas.</p>
      <FormSenha />
    </main>
  );
}
