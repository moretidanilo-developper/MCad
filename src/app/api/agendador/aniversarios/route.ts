import { connection } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { chaveAgendador, enviarAniversario, type ConfigAniversario } from "@/lib/mensageria/aniversario";
import { MODO_DEMO } from "@/lib/demo/modo";

/**
 * Rotina diária (agendador da Cloudflare, 9h de Brasília): envia a mensagem de aniversário
 * pelo WhatsApp a quem faz aniversário hoje, em cada cliente com o envio ligado.
 */
export async function POST(request: Request) {
  await connection();
  const segredo = process.env.SUPABASE_SECRET_KEY;
  if (!segredo && !MODO_DEMO) return new Response("indisponível", { status: 503 });
  const esperado = await chaveAgendador(segredo ?? "demo");
  if (request.headers.get("x-mcad-agendador") !== esperado) return new Response("não autorizado", { status: 401 });

  const admin = createAdminClient();
  const { data: entidades } = await admin.rpc("entidades_aniversario_ativo");
  const resumo: Record<string, { enviados: number; erros: number }> = {};
  for (const linha of (entidades as (string | { entidades_aniversario_ativo: string })[] | null) ?? []) {
    const entidade = typeof linha === "string" ? linha : linha.entidades_aniversario_ativo;
    const { data: cred } = await admin.rpc("credenciais_aniversario", { p_entidade: entidade });
    const cfg = (Array.isArray(cred) ? cred[0] : cred) as ConfigAniversario | null;
    if (!cfg?.ativo || cfg.modelo_status !== "aprovado") continue;
    const { data: pessoas } = await admin.rpc("aniversariantes_para_enviar", { p_entidade: entidade });
    const r = (resumo[entidade] = { enviados: 0, erros: 0 });
    for (const p of (pessoas as { associado_id: string; nome: string; telefone: string }[] | null) ?? []) {
      let erro: string | null = null;
      try {
        if (!MODO_DEMO) await enviarAniversario(cfg, p.telefone, p.nome);
      } catch (e) {
        erro = (e as Error).message;
      }
      await admin.rpc("registrar_envio_aniversario", { p_entidade: entidade, p_associado: p.associado_id, p_status: erro ? "erro" : "enviado", p_erro: erro });
      if (erro) r.erros++; else r.enviados++;
    }
  }
  return Response.json({ ok: true, resumo });
}
