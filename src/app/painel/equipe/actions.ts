"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirEquipe } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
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

  const h = await headers();
  const origem = process.env.NEXT_PUBLIC_SITE_URL ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const admin = createAdminClient();

  // A pessoa pode já ter conta (ex.: usa outro sistema no mesmo projeto)
  let userId: string | undefined;
  const { data: convite, error } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${origem}/auth/confirmar`,
    data: { nome },
  });
  if (convite?.user) userId = convite.user.id;
  else if (error) {
    for (let page = 1; page <= 20 && !userId; page++) {
      const { data: lista } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      userId = lista?.users.find((u) => u.email?.toLowerCase() === email)?.id;
      if (!lista || lista.users.length < 1000) break;
    }
    if (!userId) return { erro: "Não foi possível enviar o convite." };
  }

  const { error: e2 } = await supabase
    .from("membros_equipe")
    .upsert({ entidade_id: entidade.id, user_id: userId, nome, email, perfil_id, ativo: true }, { onConflict: "entidade_id,user_id" });
  if (e2) return { erro: erroBanco(e2.message) };
  revalidatePath("/painel/equipe");
  return { ok: true, msg: `Convite enviado para ${email}.` };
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
