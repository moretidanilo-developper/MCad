"use server";
import { revalidatePath } from "next/cache";
import { exigirEquipe } from "@/lib/auth";
import { enviarPorSmtp, type ConfigSmtp } from "@/lib/email/enviar";
import { emailTeste } from "@/lib/email/modelos";
import { MODO_DEMO } from "@/lib/demo/modo";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Resultado } from "@/lib/tipos";

const SEGURANCAS = ["ssl", "starttls", "nenhuma"] as const;

export async function salvarEmail(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, entidade } = await exigirEquipe("configuracoes.editar");
  const t = (k: string) => String(form.get(k) ?? "").trim();
  const seguranca = t("seguranca") as (typeof SEGURANCAS)[number];
  const dados = {
    entidade_id: entidade.id,
    host: t("host"),
    porta: Number(t("porta") || 587),
    seguranca: SEGURANCAS.includes(seguranca) ? seguranca : "starttls",
    usuario: t("usuario") || null,
    remetente_nome: t("remetente_nome") || null,
    remetente_email: t("remetente_email").toLowerCase(),
  };
  if (!/^[a-z0-9.-]+$/i.test(dados.host)) return { erro: "Informe o servidor SMTP (ex.: smtp.seudominio.com.br)." };
  if (!(dados.porta >= 1 && dados.porta <= 65535)) return { erro: "Porta inválida." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(dados.remetente_email)) return { erro: "Informe o e-mail do remetente." };

  const { error } = await supabase.from("config_email").upsert(dados, { onConflict: "entidade_id" });
  if (error) return { erro: "Não foi possível salvar a configuração." };
  const senha = String(form.get("senha") ?? "");
  if (senha) {
    const { error: e2 } = await supabase.rpc("salvar_senha_email", { p_entidade: entidade.id, p_senha: senha });
    if (e2) return { erro: "Servidor salvo, mas não foi possível guardar a senha." };
  }
  revalidatePath("/painel/configuracoes");
  return { ok: true, msg: "Configuração de e-mail salva. Envie um teste para conferir." };
}

export async function testarEmail(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, entidade } = await exigirEquipe("configuracoes.editar");
  const para = String(form.get("para") ?? "").trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(para)) return { erro: "Informe para qual e-mail enviar o teste." };
  if (MODO_DEMO) return { ok: true, msg: `Demonstração: o teste seria enviado para ${para}.` };

  const { data } = await createAdminClient().rpc("credenciais_email", { p_entidade: entidade.id });
  const cfg = (Array.isArray(data) ? data[0] : data) as ConfigSmtp | null;
  if (!cfg?.host) return { erro: "Salve a configuração antes de testar." };
  try {
    await enviarPorSmtp(cfg, { para, ...emailTeste(entidade.sigla ?? entidade.nome) });
  } catch (e) {
    return { erro: `O servidor recusou o envio: ${(e as Error).message}` };
  }
  await supabase.from("config_email").update({ testado_em: new Date().toISOString() }).eq("entidade_id", entidade.id);
  revalidatePath("/painel/configuracoes");
  return { ok: true, msg: `E-mail de teste enviado para ${para}.` };
}

export async function removerEmail(): Promise<Resultado> {
  const { supabase, entidade } = await exigirEquipe("configuracoes.editar");
  const { error } = await supabase.rpc("remover_config_email", { p_entidade: entidade.id });
  if (error) return { erro: "Não foi possível remover." };
  revalidatePath("/painel/configuracoes");
  return { ok: true, msg: "Configuração removida. Os e-mails voltam a sair pelo envio padrão do Mcad." };
}
