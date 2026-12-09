import type { Metadata } from "next";
import Link from "next/link";
import { FormEsqueci } from "./form";

export const metadata: Metadata = { title: "Esqueci minha senha" };

export default function Esqueci() {
  return (
    <main className="mx-auto w-full max-w-sm flex-1 px-6 py-16">
      <h1 className="text-2xl font-semibold">Esqueci minha senha</h1>
      <p className="mb-6 mt-1 text-sm text-slate-600">Informe seu e-mail. Vamos enviar um link para você criar uma nova senha.</p>
      <FormEsqueci />
      <p className="mt-6 text-center text-sm"><Link href="/entrar" className="link">Voltar ao login</Link></p>
    </main>
  );
}
