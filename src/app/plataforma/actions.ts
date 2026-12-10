"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { COOKIE_CLIENTE_PLATAFORMA, exigirSuperadmin } from "@/lib/auth";
import { cookies } from "next/headers";
import { cnpjValido, soDigitos } from "@/lib/cnpj";
import { criarAcessoComSenha } from "@/lib/convite";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Resultado } from "@/lib/tipos";

const texto = (f: FormData, k: string) => String(f.get(k) ?? "").trim() || null;
const emailOk = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);

function dadosConta(form: FormData) {
  const cnpj = soDigitos(String(form.get("cnpj") ?? ""));
  return {
    nome: texto(form, "nome") ?? "",
    sigla: texto(form, "sigla"),
    cnpj,
    responsavel: texto(form, "responsavel"),
    email_contato: texto(form, "email_contato")?.toLowerCase() ?? null,
    telefone_contato: texto(form, "telefone_contato"),
    observacoes: texto(form, "observacoes"),
  };
}

function validar(d: ReturnType<typeof dadosConta>): string | null {
  if (d.nome.length < 3) return "Informe o nome (razão social) do cliente.";
  if (!cnpjValido(d.cnpj)) return "CNPJ inválido. Confira os números.";
  if (d.email_contato && !emailOk(d.email_contato)) return "E-mail de contato inválido.";
  return null;
}

const erroCnpj = (m?: string) => (m?.includes("duplicate") || m?.includes("23505") ? "Já existe um cliente com esse CNPJ." : "Não foi possível salvar.");

/** Cria o 1º administrador do cliente (senha provisória) com o perfil Administrador. */
async function vincularAdministrador(entidadeId: string, nome: string, email: string): Promise<{ erro?: string; senha?: string; aviso?: string }> {
  // service role: o cliente ainda não tem ninguém que possa conceder acesso
  const admin = createAdminClient();
  const { userId, senha, aviso } = await criarAcessoComSenha(email, nome);
  if (!userId) return { erro: "Não foi possível criar o acesso do administrador." };
  const { data: perfil } = await admin.from("perfis_acesso").select("id").eq("entidade_id", entidadeId).eq("administrador", true).limit(1).maybeSingle();
  if (!perfil) return { erro: "O perfil Administrador do cliente não foi encontrado." };
  const { error } = await admin.from("membros_equipe").upsert(
    { entidade_id: entidadeId, user_id: userId, nome, email, perfil_id: perfil.id, ativo: true },
    { onConflict: "entidade_id,user_id" },
  );
  return error ? { erro: "Não foi possível cadastrar o administrador." } : { senha, aviso };
}

export async function criarCliente(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, userId } = await exigirSuperadmin();
  const d = dadosConta(form);
  const erro = validar(d);
  if (erro) return { erro };
  const adminNome = texto(form, "admin_nome");
  const adminEmail = texto(form, "admin_email")?.toLowerCase();
  if (!adminNome || !adminEmail || !emailOk(adminEmail)) return { erro: "Informe nome e e-mail do administrador do cliente." };
  const valor = Number(String(form.get("valor_mensalidade_padrao") ?? "0").replace(",", "."));

  const { data, error } = await supabase
    .from("entidades")
    .insert({ ...d, valor_mensalidade_padrao: Number.isFinite(valor) ? valor : 0, criado_por: userId })
    .select("id")
    .single();
  if (error) return { erro: erroCnpj(error.message) };

  const r = await vincularAdministrador(data.id, adminNome, adminEmail);
  revalidatePath("/plataforma");
  if (r.erro) redirect(`/plataforma/clientes/${data.id}?aviso=${encodeURIComponent(`Cliente salvo, mas: ${r.erro}`)}`);
  // A senha provisória aparece só agora, na tela de quem criou (não vai para a URL)
  return { ok: true, msg: `Cliente criado. Acesso do administrador: ${adminEmail}`, senha: r.senha, aviso: r.aviso, cliente: data.id };
}

export async function salvarCliente(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase } = await exigirSuperadmin();
  const id = String(form.get("id"));
  const d = dadosConta(form);
  const erro = validar(d);
  if (erro) return { erro };
  const { error } = await supabase.from("entidades").update(d).eq("id", id);
  if (error) return { erro: erroCnpj(error.message) };
  revalidatePath("/plataforma", "layout");
  return { ok: true, msg: "Dados do cliente salvos." };
}

export async function alterarSituacaoCliente(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase } = await exigirSuperadmin();
  const ativo = form.get("ativo") === "true";
  const { error } = await supabase.from("entidades").update({ ativo }).eq("id", String(form.get("id")));
  if (error) return { erro: "Não foi possível alterar a situação." };
  revalidatePath("/plataforma", "layout");
  return { ok: true, msg: ativo ? "Cliente reativado." : "Cliente suspenso. A equipe dele não consegue mais entrar." };
}

export async function adicionarAdministrador(_: Resultado, form: FormData): Promise<Resultado> {
  await exigirSuperadmin();
  const nome = texto(form, "admin_nome");
  const email = texto(form, "admin_email")?.toLowerCase();
  if (!nome || !email || !emailOk(email)) return { erro: "Informe nome e e-mail válidos." };
  const r = await vincularAdministrador(String(form.get("id")), nome, email);
  if (r.erro) return { erro: r.erro };
  revalidatePath("/plataforma", "layout");
  return { ok: true, msg: `Administrador cadastrado: ${email}.`, senha: r.senha, aviso: r.aviso };
}

/** Abre o painel de um cliente com acesso de administrador (fica registrado na auditoria do cliente). */
export async function acessarCliente(form: FormData) {
  const { supabase } = await exigirSuperadmin();
  const id = String(form.get("id") ?? "");
  const { data: ent } = await supabase.from("entidades").select("id").eq("id", id).maybeSingle();
  if (!ent) redirect("/plataforma");
  (await cookies()).set(COOKIE_CLIENTE_PLATAFORMA, id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 8 });
  await supabase.rpc("registrar_acesso", { p_entidade: id, p_acao: "acesso_plataforma", p_tabela: "entidades", p_registro: id, p_detalhes: null });
  redirect("/painel");
}

export async function voltarPlataforma() {
  (await cookies()).delete(COOKIE_CLIENTE_PLATAFORMA);
  redirect("/plataforma");
}
