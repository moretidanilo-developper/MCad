import { NextResponse, type NextRequest } from "next/server";
import { exigirEquipe, pode } from "@/lib/auth";
import { formatarCpf } from "@/lib/cpf";
import { data as fmtData, telefone } from "@/lib/format";
import { ROTULO_STATUS, type Associado } from "@/lib/tipos";
import { aplicarFiltros } from "@/lib/filtros";

const csv = (v: unknown) => {
  const s = String(v ?? "");
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function GET(request: NextRequest) {
  const { supabase, entidade, membro } = await exigirEquipe();
  if (!pode.exportar(membro.papel)) return new NextResponse("Sem permissão", { status: 403 });

  const filtros = Object.fromEntries(request.nextUrl.searchParams);
  const base = supabase.from("associados").select("*, empresas(nome)").eq("entidade_id", entidade.id);
  const { data } = await (aplicarFiltros(base as never, filtros) as typeof base).order("nome");
  const lista = (data ?? []) as (Associado & { empresas: { nome: string } | null })[];

  // LGPD: toda exportação fica registrada
  await supabase.rpc("registrar_acesso", {
    p_entidade: entidade.id,
    p_acao: "exportacao",
    p_tabela: "associados",
    p_registro: null,
    p_detalhes: { filtros, quantidade: lista.length },
  });

  const cab = ["Número", "Nome", "CPF", "Nascimento", "E-mail", "Celular", "CEP", "Endereço", "Bairro", "Cidade", "UF", "Empresa", "Cargo", "Matrícula", "Situação", "Filiação"];
  const linhas = lista.map((a) => [
    a.numero, a.nome, formatarCpf(a.cpf), fmtData(a.data_nascimento), a.email, telefone(a.telefone), a.cep,
    [a.logradouro, a.numero_endereco, a.complemento].filter(Boolean).join(", "), a.bairro, a.cidade, a.uf,
    a.empresas?.nome, a.cargo, a.matricula, ROTULO_STATUS[a.status], fmtData(a.data_filiacao),
  ]);
  // BOM + ponto e vírgula: abre direto no Excel em português
  const corpo = "﻿" + [cab, ...linhas].map((l) => l.map(csv).join(";")).join("\r\n");
  return new NextResponse(corpo, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="associados-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
