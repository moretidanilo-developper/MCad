"use server";
import { revalidatePath } from "next/cache";
import { exigirEquipe } from "@/lib/auth";

export async function revisar(form: FormData) {
  const { supabase } = await exigirEquipe("solicitacoes.aprovar");
  await supabase.rpc("revisar_solicitacao", {
    p_id: String(form.get("id")),
    p_aprovar: form.get("decisao") === "aprovar",
    p_obs: String(form.get("obs") ?? "") || null,
  });
  revalidatePath("/painel/solicitacoes");
}

export async function responderPedidoLgpd(form: FormData) {
  const { supabase, userId } = await exigirEquipe("lgpd.tratar");
  await supabase
    .from("solicitacoes_titular")
    .update({ status: form.get("decisao") === "aprovar" ? "aprovada" : "rejeitada", respondido_em: new Date().toISOString(), respondido_por: userId })
    .eq("id", String(form.get("id")));
  revalidatePath("/painel/solicitacoes");
}
