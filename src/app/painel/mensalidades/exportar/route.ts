import { NextResponse, type NextRequest } from "next/server";
import { exigirEquipe } from "@/lib/auth";
import { formatarCpf } from "@/lib/cpf";
import { competencia, data, telefone } from "@/lib/format";

const csv = (v: unknown) => {
  const s = String(v ?? "");
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function GET(request: NextRequest) {
  const { supabase, entidade } = await exigirEquipe(["admin", "diretoria", "financeiro"]);
  const sp = request.nextUrl.searchParams;
  const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const filtro = sp.get("filtro") ?? "competencia";

  let q = supabase
    .from("mensalidades")
    .select("*, associados!inner(nome, cpf, numero, telefone, email)")
    .eq("entidade_id", entidade.id);
  if (sp.get("associado")) q = q.eq("associado_id", sp.get("associado")!);
  if (filtro === "competencia") q = q.eq("competencia", `${sp.get("competencia")}-01`);
  if (filtro === "vencidas") q = q.eq("status", "aberta").lt("vencimento", hoje);
  if (filtro === "abertas") q = q.eq("status", "aberta");
  const { data: lista } = await q.order("vencimento");

  await supabase.rpc("registrar_acesso", {
    p_entidade: entidade.id, p_acao: "exportacao", p_tabela: "mensalidades", p_registro: null,
    p_detalhes: Object.fromEntries(sp),
  });

  const cab = ["Número", "Nome", "CPF", "Celular", "E-mail", "Competência", "Vencimento", "Valor", "Situação", "Pago em", "Valor pago", "Forma"];
  const linhas = (lista ?? []).map((m) => [
    m.associados.numero, m.associados.nome, formatarCpf(m.associados.cpf), telefone(m.associados.telefone), m.associados.email,
    competencia(m.competencia), data(m.vencimento), String(m.valor).replace(".", ","),
    m.status === "aberta" && m.vencimento < hoje ? "vencida" : m.status, data(m.pago_em),
    m.valor_pago != null ? String(m.valor_pago).replace(".", ",") : "", m.forma_pagamento,
  ]);
  const corpo = "﻿" + [cab, ...linhas].map((l) => l.map(csv).join(";")).join("\r\n");
  return new NextResponse(corpo, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="mensalidades-${filtro}-${hoje}.csv"`,
    },
  });
}
