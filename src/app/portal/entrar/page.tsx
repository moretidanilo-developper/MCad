import type { Metadata } from "next";
import { Suspense } from "react";
import { FormPortal } from "./form-portal";
import { Aviso } from "@/components/ui";
import { EntrarDemo } from "@/components/entrar-demo";
import { acessoDaEntidade } from "./actions";

export const metadata: Metadata = { title: "Portal do associado" };

async function Erro({ searchParams }: { searchParams: PageProps<"/portal/entrar">["searchParams"] }) {
  const { erro } = await searchParams;
  if (erro !== "sem-cadastro") return null;
  return <Aviso tipo="erro">Não encontramos um cadastro ligado a este e-mail. Procure a secretaria do sindicato.</Aviso>;
}

export default async function EntrarPortal({ searchParams }: PageProps<"/portal/entrar">) {
  const { e } = await searchParams;
  const ent = await acessoDaEntidade(typeof e === "string" ? e : undefined);
  const nascimento = ent?.portal_acesso === "nascimento";
  return (
    <main className="mx-auto w-full max-w-sm flex-1 px-6 py-16" style={ent ? ({ "--marca": ent.cor_primaria } as React.CSSProperties) : undefined}>
      {ent?.logo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={ent.logo} alt="" className="mb-4 h-14 w-auto max-w-56 object-contain" />
      )}
      {ent && <p className="text-sm font-semibold text-marca-600">{ent.sigla ?? ent.nome}</p>}
      <h1 className="text-2xl font-semibold">Portal do associado</h1>
      <p className="mb-6 mt-1 text-sm text-slate-600">
        {nascimento
          ? "Entre com seu CPF e sua data de nascimento para conferir e atualizar seus dados."
          : ent ? "Digite seu CPF. Enviaremos um código de acesso para o e-mail cadastrado no sindicato." : "Digite seu CPF para continuar."}
      </p>
      <div className="mb-4"><Suspense><Erro searchParams={searchParams} /></Suspense></div>
      <EntrarDemo area="portal" />
      <FormPortal entidade={ent?.id} modo={nascimento ? "nascimento" : "codigo"} />
    </main>
  );
}
