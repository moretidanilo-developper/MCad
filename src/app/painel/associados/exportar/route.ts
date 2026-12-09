import { NextResponse, type NextRequest } from "next/server";
import { exigirEquipe } from "@/lib/auth";
import { formatarCpf } from "@/lib/cpf";
import { data as fmtData, telefone } from "@/lib/format";
import { ROTULO_STATUS, type Associado } from "@/lib/tipos";
import { aplicarFiltros } from "@/lib/filtros";
import { buscarTodos, gerarXlsx } from "@/lib/planilha";
import { COLUNAS_PLANILHA } from "@/lib/colunas-planilha";

const csv = (v: unknown) => {
  const s = String(v ?? "");
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

type Linha = Associado & { empresas: { nome: string } | null; valor_mensalidade: number | null; isento: boolean };

export async function GET(request: NextRequest) {
  const { supabase, entidade } = await exigirEquipe("associados.exportar");

  const filtros = Object.fromEntries(request.nextUrl.searchParams);
  const formato = filtros.formato === "csv" ? "csv" : "xlsx";
  delete filtros.formato;
  const lista = await buscarTodos<Linha>((de, ate) => {
    const base = supabase.from("associados").select("*, empresas(nome)").eq("entidade_id", entidade.id);
    return (aplicarFiltros(base as never, filtros) as typeof base).order("nome").order("id").range(de, ate) as never;
  });

  // LGPD: toda exportação fica registrada
  await supabase.rpc("registrar_acesso", {
    p_entidade: entidade.id,
    p_acao: "exportacao",
    p_tabela: "associados",
    p_registro: null,
    p_detalhes: { filtros, quantidade: lista.length, formato },
  });

  // Mesmas colunas da importação: dá para exportar, corrigir no Excel e enviar de volta
  const cab = [...COLUNAS_PLANILHA, "Nº do associado"];
  const linhas = lista.map((a) => [
    a.nome, formatarCpf(a.cpf), a.rg, fmtData(a.data_nascimento), a.email, telefone(a.telefone), a.cep, a.logradouro,
    a.numero_endereco, a.complemento, a.bairro, a.cidade, a.uf, a.empresas?.nome, a.cargo, a.matricula, fmtData(a.data_admissao),
    a.base_territorial, ROTULO_STATUS[a.status], fmtData(a.data_filiacao),
    a.valor_mensalidade == null ? "" : String(a.valor_mensalidade).replace(".", ","), a.isento ? "sim" : "não", a.numero,
  ]);
  const nome = `associados-${new Date().toISOString().slice(0, 10)}`;

  if (formato === "xlsx") {
    return new NextResponse(await gerarXlsx(cab, linhas), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${nome}.xlsx"`,
      },
    });
  }
  // BOM + ponto e vírgula: abre direto no Excel em português
  const corpo = "﻿" + [cab, ...linhas].map((l) => l.map(csv).join(";")).join("\r\n");
  return new NextResponse(corpo, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nome}.csv"`,
    },
  });
}
