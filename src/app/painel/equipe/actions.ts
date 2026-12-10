"use server";
import { criarAcessoComSenha, redefinirSenhaProvisoria } from "@/lib/convite";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirEquipe } from "@/lib/auth";
import { ehPermissao } from "@/lib/permissoes";
import type { Resultado } from "@/lib/tipos";

const erroBanco = (m?: string) =>
  m?.includes("administrador") ? m : m?.includes("duplicate") || m?.includes("23505") ? "Já existe um perfil com esse nome." : "Não foi possível salvar.";

export async function convidarUsuario(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, entidade } = await exigirEquipe("equipe.gerir");
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const nome = String(form.get("nome") ?? "").trim();
  const perfil_id = String(form.get("perfil_id") ?? "");
  if (!nome || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { erro: "Informe nome e e-mail válidos." };
  if (!perfil_id) return { erro: "Escolha o perfil de acesso." };

  const { userId, senha, aviso } = await criarAcessoComSenha(email, nome);
  if (!userId) return { erro: "Não foi possível criar o acesso." };

  const { error: e2 } = await supabase
    .from("membros_equipe")
    .upsert({ entidade_id: entidade.id, user_id: userId, nome, email, perfil_id, ativo: true }, { onConflict: "entidade_id,user_id" });
  if (e2) return { erro: erroBanco(e2.message) };
  revalidatePath("/painel/equipe");
  return { ok: true, msg: `Usuário cadastrado: ${email}.`, senha, aviso };
}

/** Nova senha provisória para um usuário da equipe (esqueceu a senha, por exemplo). */
export async function novaSenhaProvisoria(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, membro } = await exigirEquipe("equipe.gerir");
  const id = String(form.get("id"));
  if (id === membro.id) return { erro: "Para trocar a sua própria senha, use \"Esqueci minha senha\" na tela de entrada." };
  const { data: alvo } = await supabase.from("membros_equipe").select("user_id, email").eq("id", id).maybeSingle();
  if (!alvo?.user_id) return { erro: "Usuário não encontrado." };
  const r = await redefinirSenhaProvisoria(alvo.user_id as string);
  if (r.erro) return { erro: r.erro };
  return { ok: true, msg: `Nova senha provisória para ${alvo.email}.`, senha: r.senha };
}

export async function alterarUsuario(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, membro } = await exigirEquipe("equipe.gerir");
  const id = String(form.get("id"));
  if (id === membro.id) return { erro: "Você não pode alterar o seu próprio acesso." };
  const patch = form.has("perfil_id") ? { perfil_id: String(form.get("perfil_id")) } : { ativo: form.get("ativo") === "true" };
  const { error } = await supabase.from("membros_equipe").update(patch).eq("id", id);
  if (error) return { erro: erroBanco(error.message) };
  revalidatePath("/painel/equipe");
  return { ok: true, msg: "Usuário atualizado." };
}

export async function salvarPerfil(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, entidade, perfil: meu } = await exigirEquipe("equipe.gerir");
  const id = String(form.get("id") ?? "");
  const nome = String(form.get("nome") ?? "").trim();
  if (nome.length < 2) return { erro: "Dê um nome ao perfil." };
  const permissoes = form.getAll("permissoes").map(String).filter(ehPermissao);
  const administrador = form.get("administrador") === "on";
  if (administrador && !meu.administrador) return { erro: "Só um administrador pode criar perfis de administrador." };

  const dados = { nome, descricao: String(form.get("descricao") ?? "").trim() || null, permissoes, administrador };
  const { data, error } = id
    ? await supabase.from("perfis_acesso").update(dados).eq("id", id).select("id").single()
    : await supabase.from("perfis_acesso").insert({ ...dados, entidade_id: entidade.id }).select("id").single();
  if (error) return { erro: erroBanco(error.message) };
  revalidatePath("/painel/equipe", "layout");
  if (!id) redirect(`/painel/equipe/perfis/${data!.id}?salvo=1`);
  return { ok: true, msg: "Perfil salvo. Vale a partir do próximo clique de quem usa esse perfil." };
}

export async function excluirPerfil(form: FormData) {
  const { supabase } = await exigirEquipe("equipe.gerir");
  const id = String(form.get("id"));
  const { count } = await supabase.from("membros_equipe").select("id", { count: "exact", head: true }).eq("perfil_id", id);
  if (count) redirect(`/painel/equipe/perfis/${id}?erro=em-uso`);
  await supabase.from("perfis_acesso").delete().eq("id", id).eq("administrador", false);
  revalidatePath("/painel/equipe", "layout");
  redirect("/painel/equipe/perfis");
}
