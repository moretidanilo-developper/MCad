import type { Metadata } from "next";
import { FormSenha } from "./form-senha";

export const metadata: Metadata = { title: "Definir senha" };

export default function DefinirSenha() {
  return (
    <main className="mx-auto w-full max-w-sm flex-1 px-6 py-16">
      <h1 className="text-2xl font-semibold">Criar senha</h1>
      <p className="mb-6 mt-1 text-sm text-slate-600">
        Crie sua senha pessoal de acesso. Se você entrou com uma senha provisória, esta troca é obrigatória. Em seguida vem a verificação em duas etapas.
      </p>
      <FormSenha />
    </main>
  );
}
