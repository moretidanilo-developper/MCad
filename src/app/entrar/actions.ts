"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Resultado } from "@/lib/tipos";
import { createAdminClient } from "@/lib/supabase/admin";
import { MODO_DEMO } from "@/lib/demo/modo";
import { enviarEmail } from "@/lib/email/enviar";
import { emailRecuperarSenha } from "@/lib/email/modelos";
import { urlPublica } from "@/lib/qr";

export async function entrarEquipe(_: Resultado, form: FormData): Promise<Resultado> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(form.get("email") ?? "").trim(),
    password: String(form.get("senha") ?? ""),
  });
  if (error) return { erro: "E-mail ou senha incorretos." };
  redirect("/entrar/2fa");
}

export async function definirSenha(_: Resultado, form: FormData): Promise<Resultado> {
  const senha = String(form.get("senha") ?? "");
  if (senha.length < 10) return { erro: "Use pelo menos 10 caracteres." };
  if (senha !== form.get("confirmacao")) return { erro: "As senhas não conferem." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: senha });
  if (error) return { erro: "Não foi possível salvar a senha. Abra o link do convite novamente." };
  redirect("/entrar/2fa");
}

/** "Esqueci minha senha": manda um link para criar nova senha. A resposta é sempre a mesma, exista ou não a conta. */
export async function pedirNovaSenha(_: Resultado, form: FormData): Promise<Resultado> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { erro: "Informe seu e-mail." };
  const resposta: Resultado = { ok: true, msg: "Se este e-mail tiver acesso ao Mcad, enviamos um link para criar uma nova senha. Confira também o spam." };
  if (MODO_DEMO) return resposta;

  const admin = createAdminClient();
  const { data: membro } = await admin.from("membros_equipe").select("entidade_id").eq("email", email).eq("ativo", true).limit(1).maybeSingle();
  const { data: link } = await admin.auth.admin.generateLink({ type: "recovery", email });
  const hash = link?.properties?.hashed_token;
  if (!hash) return resposta; // conta inexistente: não revela

  const url = await urlPublica(`/auth/confirmar?token_hash=${encodeURIComponent(hash)}&type=recovery`);
  const envio = await enviarEmail(membro?.entidade_id ?? null, { para: email, ...emailRecuperarSenha(url) });
  if (!envio.ok) {
    // Sem SMTP configurado: usa o envio padrão do Supabase (link volta para /auth/confirmar com ?code=)
    const supabase = await createClient();
    await supabase.auth.resetPasswordForEmail(email, { redirectTo: await urlPublica("/auth/confirmar") });
  }
  return resposta;
}
