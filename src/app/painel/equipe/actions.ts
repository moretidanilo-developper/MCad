"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { exigirEquipe } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Papel, Resultado } from "@/lib/tipos";

export async function convidarMembro(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, entidade } = await exigirEquipe(["admin"]);
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const nome = String(form.get("nome") ?? "").trim();
  const papel = String(form.get("papel")) as Papel;
  if (!nome || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { erro: "Informe nome e e-mail válidos." };

  const h = await headers();
  const origem = process.env.NEXT_PUBLIC_SITE_URL ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const admin = createAdminClient();

  // Usuário pode já existir (ex.: convidado por outra entidade)
  let userId: string | undefined;
  const { data: convite, error } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${origem}/auth/confirmar`,
    data: { nome },
  });
  if (convite?.user) userId = convite.user.id;
  else if (error) {
    const { data: lista } = await admin.auth.admin.listUsers({ perPage: 1000 });
    userId = lista?.users.find((u) => u.email?.toLowerCase() === email)?.id;
    if (!userId) return { erro: "Não foi possível enviar o convite." };
  }

  const { error: e2 } = await supabase
    .from("membros_equipe")
    .upsert({ entidade_id: entidade.id, user_id: userId, nome, papel, ativo: true }, { onConflict: "entidade_id,user_id" });
  if (e2) return { erro: "Convite enviado, mas não foi possível vincular à equipe." };
  revalidatePath("/painel/equipe");
  return { ok: true, msg: `Convite enviado para ${email}.` };
}

export async function alterarMembro(form: FormData) {
  const { supabase, userId } = await exigirEquipe(["admin"]);
  const id = String(form.get("id"));
  const { data: m } = await supabase.from("membros_equipe").select("user_id").eq("id", id).single();
  if (m?.user_id === userId) return; // não remove o próprio acesso
  const patch = form.has("papel") ? { papel: String(form.get("papel")) } : { ativo: form.get("ativo") === "true" };
  await supabase.from("membros_equipe").update(patch).eq("id", id);
  revalidatePath("/painel/equipe");
}

export async function salvarConfiguracoes(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, entidade } = await exigirEquipe(["admin"]);
  const num = (k: string) => Number(String(form.get(k) ?? "").replace(",", "."));
  const patch = {
    nome: String(form.get("nome") ?? "").trim(),
    sigla: String(form.get("sigla") ?? "").trim() || null,
    valor_mensalidade_padrao: num("valor_mensalidade_padrao"),
    dia_vencimento: num("dia_vencimento"),
    meses_para_inadimplencia: num("meses_para_inadimplencia"),
    validade_carteirinha_meses: num("validade_carteirinha_meses"),
  };
  if (!patch.nome) return { erro: "Informe o nome do sindicato." };
  if (!(patch.dia_vencimento >= 1 && patch.dia_vencimento <= 28)) return { erro: "Dia de vencimento entre 1 e 28." };
  const { error } = await supabase.from("entidades").update(patch).eq("id", entidade.id);
  if (error) return { erro: "Não foi possível salvar." };
  revalidatePath("/painel", "layout");
  return { ok: true, msg: "Configurações salvas." };
}

export async function publicarTermo(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, entidade } = await exigirEquipe(["admin"]);
  const texto = String(form.get("texto") ?? "").trim();
  if (texto.length < 50) return { erro: "O termo está muito curto." };
  const { data: ultimo } = await supabase
    .from("termos_privacidade").select("versao").eq("entidade_id", entidade.id).order("versao", { ascending: false }).limit(1).maybeSingle();
  const versao = (ultimo?.versao ?? 0) + 1;
  const { error } = await supabase.from("termos_privacidade").insert({ entidade_id: entidade.id, versao, texto });
  if (error) return { erro: "Não foi possível publicar." };
  revalidatePath("/painel/equipe");
  return { ok: true, msg: `Versão ${versao} publicada. Associados verão o termo no próximo acesso.` };
}
