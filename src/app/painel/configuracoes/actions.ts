"use server";
import { revalidatePath } from "next/cache";
import { exigirEquipe } from "@/lib/auth";
import type { Resultado } from "@/lib/tipos";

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
