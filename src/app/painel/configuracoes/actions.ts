"use server";
import { revalidatePath } from "next/cache";
import { exigirEquipe } from "@/lib/auth";
import type { Resultado } from "@/lib/tipos";
import { corValida } from "@/lib/aparencia";

export async function salvarConfiguracoes(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, entidade } = await exigirEquipe("configuracoes.editar");
  const num = (k: string) => Number(String(form.get(k) ?? "").replace(",", "."));
  const patch = {
    nome: String(form.get("nome") ?? "").trim(),
    sigla: String(form.get("sigla") ?? "").trim() || null,
    valor_mensalidade_padrao: num("valor_mensalidade_padrao"),
    dia_vencimento: num("dia_vencimento"),
    meses_para_inadimplencia: num("meses_para_inadimplencia"),
    validade_carteirinha_meses: num("validade_carteirinha_meses"),
    portal_acesso: form.get("portal_acesso") === "nascimento" ? "nascimento" : "codigo",
  };
  if (!patch.nome) return { erro: "Informe o nome do sindicato." };
  if (!(patch.dia_vencimento >= 1 && patch.dia_vencimento <= 28)) return { erro: "Dia de vencimento entre 1 e 28." };
  const { error } = await supabase.from("entidades").update(patch).eq("id", entidade.id);
  if (error) return { erro: "Não foi possível salvar." };
  revalidatePath("/painel", "layout");
  return { ok: true, msg: "Configurações salvas." };
}

export async function publicarTermo(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, entidade } = await exigirEquipe("configuracoes.editar");
  const texto = String(form.get("texto") ?? "").trim();
  if (texto.length < 50) return { erro: "O termo está muito curto." };
  const { data: ultimo } = await supabase
    .from("termos_privacidade").select("versao").eq("entidade_id", entidade.id).order("versao", { ascending: false }).limit(1).maybeSingle();
  const versao = (ultimo?.versao ?? 0) + 1;
  const { error } = await supabase.from("termos_privacidade").insert({ entidade_id: entidade.id, versao, texto });
  if (error) return { erro: "Não foi possível publicar." };
  revalidatePath("/painel/configuracoes");
  return { ok: true, msg: `Versão ${versao} publicada. Associados verão o termo no próximo acesso.` };
}

export async function salvarAparencia(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, entidade } = await exigirEquipe("configuracoes.editar");
  const cor_primaria = String(form.get("cor_primaria") ?? "");
  const cor_cabecalho = String(form.get("cor_cabecalho") ?? "");
  const tema = form.get("tema") === "escuro" ? "escuro" : "claro";
  if (!corValida(cor_primaria) || !corValida(cor_cabecalho)) return { erro: "Escolha cores válidas." };
  const cor_secundaria = String(form.get("cor_secundaria") ?? "");
  const patch: Record<string, unknown> = { cor_primaria, cor_cabecalho, tema, cor_secundaria: corValida(cor_secundaria) ? cor_secundaria : null };
  const logo = String(form.get("logo") ?? "");
  if (form.get("remover_logo") === "1") patch.logo = null;
  else if (logo) {
    if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(logo) || logo.length > 280000)
      return { erro: "Logo inválido ou grande demais. Use PNG, JPG ou WebP." };
    patch.logo = logo;
  }
  const { error } = await supabase.from("entidades").update(patch).eq("id", entidade.id);
  if (error) return { erro: "Não foi possível salvar a aparência." };
  revalidatePath("/", "layout");
  return { ok: true, msg: "Aparência salva." };
}
