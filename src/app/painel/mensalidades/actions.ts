"use server";
import { revalidatePath } from "next/cache";
import { exigirEquipe } from "@/lib/auth";
import type { Resultado } from "@/lib/tipos";

export async function gerarMensalidades(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, entidade } = await exigirEquipe(["admin", "financeiro"]);
  const comp = String(form.get("competencia") ?? ""); // AAAA-MM
  if (!/^\d{4}-\d{2}$/.test(comp)) return { erro: "Competência inválida." };
  const { data, error } = await supabase.rpc("gerar_mensalidades", { p_entidade: entidade.id, p_competencia: `${comp}-01` });
  if (error) return { erro: error.message };
  revalidatePath("/painel/mensalidades");
  return { ok: true, msg: data ? `${data} mensalidade(s) gerada(s).` : "Todas as mensalidades desta competência já existiam." };
}

export async function recalcularInadimplencia(): Promise<Resultado> {
  const { supabase, entidade } = await exigirEquipe(["admin", "financeiro"]);
  const { data, error } = await supabase.rpc("atualizar_inadimplencia", { p_entidade: entidade.id });
  if (error) return { erro: error.message };
  const r = (data as { novos_inadimplentes: number; regularizados: number }[])[0];
  revalidatePath("/painel");
  return { ok: true, msg: `${r.novos_inadimplentes} passaram a inadimplente e ${r.regularizados} voltaram a ativo.` };
}

export async function darBaixa(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, userId } = await exigirEquipe(["admin", "financeiro"]);
  const id = String(form.get("id"));
  const valor = Number(String(form.get("valor_pago") ?? "").replace(",", "."));
  const pago_em = String(form.get("pago_em") ?? "");
  if (!pago_em) return { erro: "Informe a data do pagamento." };
  if (!(valor >= 0)) return { erro: "Valor inválido." };
  const { error } = await supabase
    .from("mensalidades")
    .update({ status: "paga", pago_em, valor_pago: valor, forma_pagamento: String(form.get("forma") ?? "") || null, baixado_por: userId })
    .eq("id", id);
  if (error) return { erro: "Não foi possível registrar o pagamento." };
  revalidatePath("/painel/mensalidades");
  return { ok: true, msg: "Pagamento registrado." };
}

export async function mudarSituacaoMensalidade(form: FormData) {
  const { supabase } = await exigirEquipe(["admin", "financeiro"]);
  const acao = String(form.get("acao"));
  const patch =
    acao === "cancelar"
      ? { status: "cancelada" }
      : { status: "aberta", pago_em: null, valor_pago: null, forma_pagamento: null, baixado_por: null };
  await supabase.from("mensalidades").update(patch).eq("id", String(form.get("id")));
  revalidatePath("/painel/mensalidades");
}
