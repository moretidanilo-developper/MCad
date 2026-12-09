"use server";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { cpfValido, somenteDigitos } from "@/lib/cpf";
import { enviarEmail, temSmtp } from "@/lib/email/enviar";
import { emailCodigo } from "@/lib/email/modelos";

export type EstadoPortal = { etapa: "cpf" | "codigo"; cpf?: string; destino?: string; erro?: string };

function mascararEmail(email: string) {
  const [u, d] = email.split("@");
  return `${u.slice(0, 2)}${"*".repeat(Math.max(u.length - 2, 3))}@${d}`;
}

/** Cadastro mais recente com e-mail para este CPF (o associado pode estar em mais de um cliente). */
async function cadastroDoCpf(cpf: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("associados")
    .select("email, entidade_id, entidades(nome, sigla)")
    .eq("cpf", cpf)
    .is("anonimizado_em", null)
    .not("email", "is", null)
    .order("criado_em", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data?.email) return null;
  const ent = data.entidades as unknown as { nome: string; sigla: string | null } | null;
  return { email: data.email.toLowerCase() as string, entidadeId: data.entidade_id as string, entidade: ent?.sigla ?? ent?.nome ?? "Mcad" };
}

async function emailDoCpf(cpf: string) {
  return (await cadastroDoCpf(cpf))?.email ?? null;
}

/** Gera o código no Supabase Auth sem enviar e manda pelo SMTP do cliente. */
async function enviarPeloCliente(c: { email: string; entidadeId: string; entidade: string }) {
  const admin = createAdminClient();
  let { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: c.email });
  if (error) {
    await admin.auth.admin.createUser({ email: c.email, email_confirm: true });
    ({ data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: c.email }));
  }
  const codigo = data?.properties?.email_otp;
  if (error || !codigo) return false;
  const envio = await enviarEmail(c.entidadeId, { para: c.email, ...emailCodigo(c.entidade, codigo) });
  return envio.ok;
}

export async function enviarCodigo(_: EstadoPortal, form: FormData): Promise<EstadoPortal> {
  const cpf = somenteDigitos(String(form.get("cpf")));
  if (!cpfValido(cpf)) return { etapa: "cpf", erro: "CPF inválido. Confira os números." };

  const cadastro = await cadastroDoCpf(cpf);
  const email = cadastro?.email ?? null;
  // Resposta igual com ou sem cadastro, para não revelar quem é associado.
  if (cadastro) {
    let enviado: boolean;
    if (await temSmtp(cadastro.entidadeId)) enviado = await enviarPeloCliente(cadastro);
    else {
      // Sem SMTP configurado: usa o envio padrão do Supabase Auth
      const supabase = await createClient();
      const { error } = await supabase.auth.signInWithOtp({ email: cadastro.email, options: { shouldCreateUser: true } });
      enviado = !error;
    }
    if (!enviado) return { etapa: "cpf", erro: "Não foi possível enviar o código agora. Tente em alguns minutos." };
  }
  return { etapa: "codigo", cpf, destino: email ? mascararEmail(email) : "o e-mail cadastrado" };
}

export async function verificarCodigo(_: EstadoPortal | undefined, form: FormData): Promise<EstadoPortal> {
  const cpf = somenteDigitos(String(form.get("cpf")));
  const estado: EstadoPortal = { etapa: "codigo", cpf };
  const token = somenteDigitos(String(form.get("codigo")));
  const email = await emailDoCpf(cpf);
  if (!email) return { ...estado, erro: "Código inválido ou expirado." };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) return { ...estado, erro: "Código inválido ou expirado." };
  redirect("/portal");
}
