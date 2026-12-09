import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FormEntrar } from "./form-entrar";
import { Aviso } from "@/components/ui";
import { EntrarDemo } from "@/components/entrar-demo";

export const metadata: Metadata = { title: "Entrar (equipe)" };

const mensagens: Record<string, string> = {
  "sem-acesso": "Seu usuário não está vinculado à equipe de nenhum sindicato. Fale com o administrador.",
  suspenso: "O acesso desta conta está suspenso. Fale com o suporte do Mcad.",
  convite: "O link do convite expirou ou já foi usado. Peça um novo ao administrador.",
  link: "O link expirou ou já foi usado. Peça um novo em Esqueci minha senha.",
};

async function MensagemErro({ searchParams }: { searchParams: PageProps<"/entrar">["searchParams"] }) {
  const { erro } = await searchParams;
  const texto = typeof erro === "string" ? mensagens[erro] : undefined;
  return texto ? <Aviso tipo="erro">{texto}</Aviso> : null;
}

export default function Entrar({ searchParams }: PageProps<"/entrar">) {
  return (
    <main className="mx-auto w-full max-w-sm flex-1 px-6 py-16">
      <h1 className="text-2xl font-semibold">Equipe do sindicato</h1>
      <p className="mb-6 mt-1 text-sm text-slate-600">Entre com seu e-mail e senha. Em seguida pediremos o código do autenticador.</p>
      <div className="mb-4">
        <Suspense>
          <MensagemErro searchParams={searchParams} />
        </Suspense>
      </div>
      <EntrarDemo area="equipe" />
      <FormEntrar />
      <p className="mt-4 text-center text-sm">
        <Link href="/entrar/esqueci" className="link">Esqueci minha senha</Link>
      </p>
      <p className="mt-6 text-center text-sm">
        É associado? <Link href="/portal/entrar" className="link">Acesse o portal</Link>
      </p>
    </main>
  );
}
