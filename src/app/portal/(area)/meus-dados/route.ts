import { NextResponse } from "next/server";
import { exigirAssociado } from "@/lib/auth";

/** Portabilidade (LGPD art. 18): o associado baixa tudo o que o sistema tem sobre ele. */
export async function GET() {
  const { supabase, associado } = await exigirAssociado();
  const [historico, mensalidades, consentimentos, solicitacoes, pedidos] = await Promise.all([
    supabase.from("historico_status").select("status_anterior, status_novo, motivo, alterado_em").eq("associado_id", associado.id),
    supabase.from("mensalidades").select("competencia, valor, vencimento, status, pago_em, valor_pago, forma_pagamento").eq("associado_id", associado.id),
    supabase.from("consentimentos").select("aceito_em, canal, termos_privacidade(versao)").eq("associado_id", associado.id),
    supabase.from("solicitacoes_alteracao").select("campos, status, criado_em, revisado_em").eq("associado_id", associado.id),
    supabase.from("solicitacoes_titular").select("tipo, descricao, status, criado_em, respondido_em").eq("associado_id", associado.id),
  ]);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { carteirinha_token, user_id, entidade_id, ...cadastro } = associado;
  const corpo = {
    gerado_em: new Date().toISOString(),
    cadastro,
    historico_filiacao: historico.data,
    mensalidades: mensalidades.data,
    consentimentos: consentimentos.data,
    solicitacoes_de_alteracao: solicitacoes.data,
    pedidos_lgpd: pedidos.data,
  };
  return new NextResponse(JSON.stringify(corpo, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="meus-dados-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
