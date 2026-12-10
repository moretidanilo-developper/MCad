"use server";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { COOKIE_DEMO, MODO_DEMO } from "@/lib/demo/modo";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { cpfValido, somenteDigitos } from "@/lib/cpf";
import { enviarEmail, temSmtp } from "@/lib/email/enviar";
import { emailCodigo } from "@/lib/email/modelos";

export type EstadoPortal = { etapa: "cpf" | "codigo" | "nascimento"; cpf?: string; destino?: string; entidade?: string; erro?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Contas do portal para entrada por nascimento: endereço fictício, nunca recebe e-mail. */
const DOMINIO_CONTA_PORTAL = "portal.mcad.mdeploy.com.br";

/** Como o cliente recebe os associados no portal (para a tela de entrada vinda do QR Code). */
export async function acessoDaEntidade(id: string | undefined) {
  if (!id || !UUID.test(id)) return null;
  const { data } = await createAdminClient().rpc("portal_acesso_da_entidade", { p_entidade: id });
  const e = (data as { nome: string; sigla: string | null; portal_acesso: string; logo: string | null; cor_primaria: string }[] | null)?.[0];
  return e ? { id, ...e } : null;
}

/** O CPF pertence a um cliente que usa entrada por data de nascimento? */
async function cpfUsaNascimento(cpf: string, entidade?: string) {
  const admin = createAdminClient();
  let q = admin.from("associados").select("entidade_id, entidades(portal_acesso)").eq("cpf", cpf).is("anonimizado_em", null);
  if (entidade && UUID.test(entidade)) q = q.eq("entidade_id", entidade);
  const { data } = await q.limit(5);
  return (data ?? []).some((a) => (a.entidades as unknown as { portal_acesso?: string } | null)?.portal_acesso === "nascimento");
}

function lerNascimento(v: string) {
  const m = v.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/) ?? v.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const [d, mes, a] = m[1].length === 4 ? [m[3], m[2], m[1]] : [m[1], m[2], m[3]];
  const iso = `${a}-${mes}-${d}`;
  const t = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(t.getTime()) || t.toISOString().slice(0, 10) !== iso || Number(a) < 1900 || t > new Date()) return null;
  return iso;
}

export async function entrarComNascimento(estado: EstadoPortal, form: FormData): Promise<EstadoPortal> {
  const cpf = somenteDigitos(String(form.get("cpf") ?? ""));
  const entidade = String(form.get("entidade") ?? "") || undefined;
  const base: EstadoPortal = { etapa: "nascimento", cpf: estado.cpf, entidade };
  if (!cpfValido(cpf)) return { ...base, erro: "CPF inválido. Confira os números." };
  const nascimento = lerNascimento(String(form.get("nascimento") ?? ""));
  if (!nascimento) return { ...base, erro: "Data de nascimento inválida. Use o formato dd/mm/aaaa." };

  const h = await headers();
  const ip = h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("entrar_por_nascimento", {
    p_entidade: entidade && UUID.test(entidade) ? entidade : null, p_cpf: cpf, p_nascimento: nascimento, p_ip: ip,
  });
  const r = (data as { resultado: string; associado_id: string }[] | null)?.[0];
  if (error || !r) return { ...base, erro: "Não foi possível entrar agora. Tente em alguns minutos." };
  if (r.resultado === "bloqueado") return { ...base, erro: "Muitas tentativas erradas. Tente de novo daqui a 1 hora ou procure a secretaria do sindicato." };
  if (r.resultado !== "ok") return { ...base, erro: "CPF ou data de nascimento não conferem. Se o erro continuar, procure a secretaria do sindicato." };

  if (MODO_DEMO) {
    (await cookies()).set(COOKIE_DEMO, "associado", { httpOnly: true, sameSite: "lax", path: "/" });
    redirect("/portal/emitir");
  }

  // Conta própria do portal para este cadastro (não reaproveita a conta de e-mail da pessoa)
  const email = `associado-${r.associado_id}@${DOMINIO_CONTA_PORTAL}`;
  let link = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (link.error) {
    await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: { mcad_portal: true } });
    link = await admin.auth.admin.generateLink({ type: "magiclink", email });
  }
  const tokenHash = link.data?.properties?.hashed_token;
  const userId = link.data?.user?.id;
  if (link.error || !tokenHash || !userId) return { ...base, erro: "Não foi possível entrar agora. Tente em alguns minutos." };
  const { error: eVinc } = await admin.rpc("vincular_associado_usuario", { p_associado: r.associado_id, p_user: userId });
  if (eVinc) return { ...base, erro: "Não foi possível entrar agora. Tente em alguns minutos." };
  const supabase = await createClient();
  const { error: eSessao } = await supabase.auth.verifyOtp({ type: "email", token_hash: tokenHash });
  if (eSessao) return { ...base, erro: "Não foi possível entrar agora. Tente em alguns minutos." };
  // Entrou pelo CPF: vai direto conferir os dados e gerar a carteirinha
  redirect("/portal/emitir");
}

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
  const entidade = String(form.get("entidade") ?? "") || undefined;
  if (await cpfUsaNascimento(cpf, entidade)) return { etapa: "nascimento", cpf, entidade };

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
