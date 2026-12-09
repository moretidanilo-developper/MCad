"use server";
import { revalidatePath } from "next/cache";
import { exigirEquipe } from "@/lib/auth";
import { MODO_DEMO } from "@/lib/demo/modo";
import { createAdminClient } from "@/lib/supabase/admin";
import { enviarCodigoTelefone, type ConfigMensageria } from "@/lib/mensageria/enviar";
import { provedor, telefoneInternacional } from "@/lib/mensageria/provedores";
import type { Resultado } from "@/lib/tipos";

export async function salvarMensageria(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, entidade } = await exigirEquipe("configuracoes.editar");
  const t = (k: string) => String(form.get(k) ?? "").trim();
  const canal = t("canal");
  if (canal === "desligado") {
    const { error } = await supabase.from("config_mensageria").upsert(
      { entidade_id: entidade.id, canal: "desligado", provedor: t("provedor") || "whatsapp_meta" }, { onConflict: "entidade_id" });
    if (error) return { erro: "Não foi possível salvar." };
    revalidatePath("/painel/configuracoes");
    return { ok: true, msg: "Confirmação do celular desligada." };
  }
  const p = provedor(t("provedor"));
  if (!p || p.canal !== canal) return { erro: "Escolha um provedor do canal escolhido." };
  const parametros: Record<string, string> = {};
  for (const c of p.campos) {
    const v = t(`p_${c.chave}`) || c.padrao || "";
    if (c.obrigatorio && !v) return { erro: `Informe: ${c.rotulo}.` };
    if (v) parametros[c.chave] = v.slice(0, 200);
  }
  const { error } = await supabase.from("config_mensageria").upsert(
    { entidade_id: entidade.id, canal, provedor: p.id, parametros }, { onConflict: "entidade_id" });
  if (error) return { erro: "Não foi possível salvar a configuração." };
  const token = String(form.get("token") ?? "").trim();
  if (token) {
    const { error: e2 } = await supabase.rpc("salvar_token_mensageria", { p_entidade: entidade.id, p_token: token });
    if (e2) return { erro: "Configuração salva, mas não foi possível guardar o token." };
  }
  revalidatePath("/painel/configuracoes");
  return { ok: true, msg: "Configuração salva. Envie um teste para conferir." };
}

export async function testarMensageria(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, entidade } = await exigirEquipe("configuracoes.editar");
  const para = String(form.get("para") ?? "");
  if (!telefoneInternacional(para)) return { erro: "Informe um celular com DDD." };
  if (MODO_DEMO) return { ok: true, msg: `Demonstração: o código de teste 123456 seria enviado para ${para}.` };
  const { data } = await createAdminClient().rpc("credenciais_mensageria", { p_entidade: entidade.id });
  const cfg = (Array.isArray(data) ? data[0] : data) as ConfigMensageria | null;
  if (!cfg || cfg.canal === "desligado") return { erro: "Escolha o canal e salve antes de testar." };
  try {
    await enviarCodigoTelefone(cfg, para, "123456", entidade.sigla ?? "Mcad");
  } catch (e) {
    return { erro: `O provedor recusou o envio: ${(e as Error).message}` };
  }
  await supabase.from("config_mensageria").update({ testado_em: new Date().toISOString() }).eq("entidade_id", entidade.id);
  revalidatePath("/painel/configuracoes");
  return { ok: true, msg: `Código de teste 123456 enviado para ${para}.` };
}

export async function removerMensageria(): Promise<Resultado> {
  const { supabase, entidade } = await exigirEquipe("configuracoes.editar");
  const { error } = await supabase.rpc("remover_config_mensageria", { p_entidade: entidade.id });
  if (error) return { erro: "Não foi possível remover." };
  revalidatePath("/painel/configuracoes");
  return { ok: true, msg: "Configuração e token removidos." };
}
