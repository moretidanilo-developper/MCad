import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Associado } from "@/lib/tipos";
import type { Canal } from "./provedores";

/** Canal de confirmação do celular que o cliente ligou (ou null se desligado). */
export async function canalConfirmacao(entidadeId: string): Promise<Canal | null> {
  const { data } = await createAdminClient().from("config_mensageria").select("canal").eq("entidade_id", entidadeId).maybeSingle();
  return data?.canal === "whatsapp" || data?.canal === "sms" ? data.canal : null;
}

export const celularConfirmado = (a: Pick<Associado, "telefone" | "telefone_confirmado">) =>
  !!a.telefone && a.telefone_confirmado === a.telefone;
