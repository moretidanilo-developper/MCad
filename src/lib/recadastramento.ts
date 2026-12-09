import "server-only";
import type { Cliente } from "@/lib/supabase/server";

/** Campanha de recadastramento aberta que o associado ainda não respondeu (ou null). */
export async function campanhaPendente(supabase: Cliente, associadoId: string) {
  const [{ data: campanhas }, { data: envios }] = await Promise.all([
    supabase.from("campanhas_recadastramento").select("id, titulo, prazo, encerrada_em"),
    supabase.from("campanha_envios").select("campanha_id, confirmado_em").eq("associado_id", associadoId),
  ]);
  const abertas = (campanhas ?? []).filter((c) => !c.encerrada_em);
  const pend = (envios ?? []).find((e) => !e.confirmado_em && abertas.some((c) => c.id === e.campanha_id));
  return pend ? (abertas.find((c) => c.id === pend.campanha_id) as { id: string; titulo: string; prazo: string | null }) : null;
}
