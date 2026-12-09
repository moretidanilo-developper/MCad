import { buscarTodos, gerarXlsx } from "@/lib/planilha";
import { NextResponse, type NextRequest } from "next/server";
import { exigirEquipe } from "@/lib/auth";
import { formatarCpf } from "@/lib/cpf";
import { competencia, data, telefone } from "@/lib/format";

export async function GET(request: NextRequest) {
  const { supabase, entidade } = await exigirEquipe("mensalidades.exportar");
  const sp = request.nextUrl.searchParams;
  const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const filtro = sp.get("filtro") ?? "competencia";

  const lista = await buscarTodos<any>((de, ate) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    let q = supabase
      .from("mensalidades")
      .select("*, associados!inner(nome, cpf, numero, telefone, email)")
      .eq("entidade_id", entidade.id);
    if (sp.get("associado")) q = q.eq("associado_id", sp.get("associado")!);
    if (filtro === "competencia") q = q.eq("competencia", `${sp.get("competencia")}-01`);
    if (filtro === "vencidas") q = q.eq("status", "aberta").lt("vencimento", hoje);
    if (filtro === "abertas") q = q.eq("status", "aberta");
    return q.order("vencimento").order("id").range(de, ate);
  });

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
  return new NextResponse(await gerarXlsx(cab, linhas, "Mensalidades"), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="mensalidades-${filtro}-${hoje}.xlsx"`,
    },
  });
}
