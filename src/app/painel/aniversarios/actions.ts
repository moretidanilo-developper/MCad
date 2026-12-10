"use server";
import { revalidatePath } from "next/cache";
import { exigirEquipe } from "@/lib/auth";
import { MODO_DEMO } from "@/lib/demo/modo";
import { createAdminClient } from "@/lib/supabase/admin";
import { consultarModelo, criarModelo, enviarAniversario, validarTexto, type ConfigAniversario } from "@/lib/mensageria/aniversario";
import { telefoneInternacional } from "@/lib/mensageria/provedores";
import type { Resultado } from "@/lib/tipos";

async function credenciais(entidade: string) {
  const { data } = await createAdminClient().rpc("credenciais_aniversario", { p_entidade: entidade });
  return (Array.isArray(data) ? data[0] : data) as ConfigAniversario | null;
}

async function garantirConfig(supabase: Awaited<ReturnType<typeof exigirEquipe>>["supabase"], entidade: string) {
  const { data } = await supabase.from("config_aniversario").select("entidade_id").eq("entidade_id", entidade).maybeSingle();
  if (!data) await supabase.from("config_aniversario").insert({ entidade_id: entidade });
}

export async function salvarConta(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, entidade } = await exigirEquipe("configuracoes.editar");
  const t = (k: string) => String(form.get(k) ?? "").replace(/\s/g, "");
  const phone = t("phone_number_id"), waba = t("waba_id"), token = String(form.get("token") ?? "").trim();
  if (phone && !/^\d{5,30}$/.test(phone)) return { erro: "O ID do número de telefone tem só números." };
  if (waba && !/^\d{5,30}$/.test(waba)) return { erro: "O ID da conta do WhatsApp Business tem só números." };
  await garantirConfig(supabase, entidade.id);
  const { error } = await supabase.from("config_aniversario")
    .update({ phone_number_id: phone || null, waba_id: waba || null }).eq("entidade_id", entidade.id);
  if (error) return { erro: "Não foi possível salvar." };
  if (token) {
    const { error: e2 } = await supabase.rpc("salvar_token_aniversario", { p_entidade: entidade.id, p_token: token });
    if (e2) return { erro: "Conta salva, mas não foi possível guardar o token." };
  }
  revalidatePath("/painel/aniversarios");
  return { ok: true, msg: "Conta do WhatsApp salva." };
}

export async function enviarParaAprovacao(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, entidade } = await exigirEquipe("configuracoes.editar");
  const texto = String(form.get("texto") ?? "").trim();
  const v = validarTexto(texto);
  if (v.erro) return { erro: v.erro };
  await garantirConfig(supabase, entidade.id);
  const { error } = await supabase.from("config_aniversario").update({ texto }).eq("entidade_id", entidade.id);
  if (error) return { erro: "Não foi possível salvar a mensagem." };
  const admin = createAdminClient();
  if (MODO_DEMO) {
    await admin.rpc("definir_modelo_aniversario", { p_entidade: entidade.id, p_nome: `aniversario_demo`, p_status: "em_analise", p_motivo: null });
    revalidatePath("/painel/aniversarios");
    return { ok: true, msg: "Demonstração: mensagem enviada para aprovação. Clique em Atualizar status." };
  }
  const cfg = await credenciais(entidade.id);
  if (!cfg) return { erro: "Salve a conta do WhatsApp primeiro." };
  try {
    const m = await criarModelo({ ...cfg, texto }, texto);
    await admin.rpc("definir_modelo_aniversario", { p_entidade: entidade.id, p_nome: m.nome, p_status: m.status, p_motivo: null });
  } catch (e) {
    revalidatePath("/painel/aniversarios");
    return { erro: `A Meta recusou: ${(e as Error).message}` };
  }
  revalidatePath("/painel/aniversarios");
  return { ok: true, msg: "Mensagem enviada para aprovação da Meta. Costuma levar de minutos a algumas horas." };
}

export async function atualizarStatus(): Promise<Resultado> {
  const { entidade } = await exigirEquipe("configuracoes.editar");
  const admin = createAdminClient();
  if (MODO_DEMO) {
    await admin.rpc("definir_modelo_aniversario", { p_entidade: entidade.id, p_nome: null, p_status: "aprovado", p_motivo: null });
    revalidatePath("/painel/aniversarios");
    return { ok: true, msg: "Demonstração: mensagem aprovada." };
  }
  const cfg = await credenciais(entidade.id);
  if (!cfg) return { erro: "Nada para consultar." };
  try {
    const s = await consultarModelo(cfg);
    await admin.rpc("definir_modelo_aniversario", { p_entidade: entidade.id, p_nome: null, p_status: s.status, p_motivo: s.motivo });
    revalidatePath("/painel/aniversarios");
    return s.status === "aprovado" ? { ok: true, msg: "Mensagem aprovada pela Meta. Agora é só ligar o envio automático." }
      : s.status === "rejeitado" ? { erro: `A Meta rejeitou a mensagem${s.motivo ? ` (${s.motivo})` : ""}. Ajuste o texto e envie de novo.` }
      : { ok: true, msg: "Ainda em análise na Meta. Confira de novo mais tarde." };
  } catch (e) {
    return { erro: (e as Error).message };
  }
}

export async function ligarEnvio(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, entidade } = await exigirEquipe("configuracoes.editar");
  const ativo = form.get("ativo") === "1";
  const { data, error } = await supabase.from("config_aniversario").update({ ativo }).eq("entidade_id", entidade.id).select("ativo").maybeSingle();
  if (error || !data) return { erro: "Não foi possível alterar." };
  revalidatePath("/painel/aniversarios");
  if (ativo && !data.ativo) return { erro: "Só dá para ligar depois que a Meta aprovar a mensagem." };
  return { ok: true, msg: ativo ? "Envio automático ligado. Todo dia às 9h." : "Envio automático desligado." };
}

export async function enviarTeste(_: Resultado, form: FormData): Promise<Resultado> {
  const { entidade, membro } = await exigirEquipe("configuracoes.editar");
  const para = String(form.get("para") ?? "");
  if (!telefoneInternacional(para)) return { erro: "Informe um celular com DDD." };
  if (MODO_DEMO) return { ok: true, msg: `Demonstração: a mensagem seria enviada para ${para}.` };
  const cfg = await credenciais(entidade.id);
  if (!cfg) return { erro: "Configure a mensagem primeiro." };
  try {
    await enviarAniversario(cfg, para, membro.nome);
  } catch (e) {
    return { erro: `Não foi possível enviar: ${(e as Error).message}` };
  }
  return { ok: true, msg: `Mensagem de teste enviada para ${para}.` };
}
