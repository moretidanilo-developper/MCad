"use server";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { cpfValido, somenteDigitos } from "@/lib/cpf";

export type EstadoPortal = { etapa: "cpf" | "codigo"; cpf?: string; destino?: string; erro?: string };

function mascararEmail(email: string) {
  const [u, d] = email.split("@");
  return `${u.slice(0, 2)}${"*".repeat(Math.max(u.length - 2, 3))}@${d}`;
}

async function emailDoCpf(cpf: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("associados")
    .select("email")
    .eq("cpf", cpf)
    .is("anonimizado_em", null)
    .not("email", "is", null)
    .order("criado_em")
    .limit(1)
    .maybeSingle();
  return data?.email?.toLowerCase() ?? null;
}

export async function enviarCodigo(_: EstadoPortal, form: FormData): Promise<EstadoPortal> {
  const cpf = somenteDigitos(String(form.get("cpf")));
  if (!cpfValido(cpf)) return { etapa: "cpf", erro: "CPF inválido. Confira os números." };

  const email = await emailDoCpf(cpf);
  // Resposta igual com ou sem cadastro, para não revelar quem é associado.
  if (email) {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    if (error) return { etapa: "cpf", erro: "Não foi possível enviar o código agora. Tente em alguns minutos." };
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
