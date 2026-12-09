import { BUCKET_FOTOS } from "@/lib/demo/modo";
import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@supabase/supabase-js";
import { data } from "@/lib/format";
import { io } from "next/cache";
import { MODO_DEMO, SCHEMA } from "@/lib/demo/modo";

export const instant = false;
export const metadata: Metadata = { title: "Validação de carteirinha", robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Página aberta ao escanear o QR Code. Mostra só nome, foto e situação (LGPD). */
export default async function Validar({ params }: PageProps<"/v/[token]">) {
  const { token } = await params;
  await io();
  const anon = MODO_DEMO
    ? createAdminClient()
    : createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
        db: { schema: SCHEMA },
        auth: { persistSession: false },
      });
  const { data: linhas } = UUID.test(token) ? await anon.rpc("validar_carteirinha", { p_token: token }) : { data: null };
  const r = (linhas as { nome: string; foto_path: string | null; situacao: string; valida_ate: string | null; entidade: string; numero: number }[] | null)?.[0];

  let foto: string | null = null;
  if (r?.foto_path) {
    const { data: f } = await createAdminClient().storage.from(BUCKET_FOTOS).createSignedUrl(r.foto_path, 120);
    foto = f?.signedUrl ?? null;
  }
  const ativo = r?.situacao === "ATIVO";
  const agora = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-10">
      {!r ? (
        <div className="cartao border-red-300 text-center">
          <p className="text-2xl font-bold text-red-700">Carteirinha não encontrada</p>
          <p className="mt-2 text-sm text-slate-600">O QR Code é inválido ou foi substituído por um mais novo.</p>
        </div>
      ) : (
        <div className={`cartao text-center ${ativo ? "border-green-400" : "border-red-400"} border-2`}>
          <p className="text-sm text-slate-500">{r.entidade}</p>
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={foto} alt={`Foto de ${r.nome}`} className="mx-auto mt-3 h-40 w-32 rounded-md object-cover" />
          ) : null}
          <p className="mt-3 text-lg font-semibold">{r.nome}</p>
          <p className="text-sm text-slate-500">Associado nº {r.numero}</p>
          <p className={`mt-4 rounded-md py-3 text-2xl font-bold ${ativo ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
            {ativo ? "ASSOCIADO ATIVO" : "NÃO ESTÁ ATIVO"}
          </p>
          {r.valida_ate && <p className="mt-2 text-xs text-slate-500">Carteirinha válida até {data(r.valida_ate)}</p>}
          <p className="mt-1 text-xs text-slate-400">Consultado em {agora}</p>
        </div>
      )}
    </main>
  );
}
