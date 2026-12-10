"use server";
import { revalidatePath } from "next/cache";
import { exigirEquipe } from "@/lib/auth";
import type { Resultado } from "@/lib/tipos";
import { data } from "@/lib/format";

/** Emissão pela equipe: mesmas regras do autoatendimento (cadastro completo + foto de até 12 meses). */
export async function emitirCredencial(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase } = await exigirEquipe("carteirinha.gerir");
  const id = String(form.get("id") ?? "");
  const { data: validade, error } = await supabase.rpc("emitir_credencial", { p_associado: id });
  if (error) return { erro: error.message || "Não foi possível emitir a credencial." };
  revalidatePath("/painel/credenciais", "layout");
  revalidatePath(`/painel/associados/${id}`);
  return { ok: true, msg: `Credencial emitida, válida até ${data(validade as string)}. Já pode imprimir.` };
}
