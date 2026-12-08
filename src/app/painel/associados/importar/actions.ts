"use server";
import { revalidatePath } from "next/cache";
import { exigirEquipe } from "@/lib/auth";
import { cpfValido, somenteDigitos } from "@/lib/cpf";
import { lerCsv, lerData, normalizarCabecalho } from "@/lib/csv";
import { STATUS_FILIACAO, type StatusFiliacao } from "@/lib/tipos";

export type ResultadoImportacao = {
  importados?: number;
  erros?: { linha: number; motivo: string }[];
  erro?: string;
};

// Nomes de coluna aceitos (após normalização) para cada campo
const SINONIMOS: Record<string, string[]> = {
  nome: ["nome", "nome_completo", "associado"],
  cpf: ["cpf"],
  rg: ["rg", "identidade"],
  data_nascimento: ["data_nascimento", "nascimento", "data_de_nascimento", "dt_nascimento"],
  email: ["email", "e_mail"],
  telefone: ["telefone", "celular", "fone", "whatsapp"],
  cep: ["cep"],
  logradouro: ["logradouro", "endereco", "rua"],
  numero_endereco: ["numero", "numero_endereco", "n"],
  complemento: ["complemento"],
  bairro: ["bairro"],
  cidade: ["cidade", "municipio"],
  uf: ["uf", "estado"],
  empresa: ["empresa", "empregador"],
  cargo: ["cargo", "funcao"],
  matricula: ["matricula"],
  data_admissao: ["data_admissao", "admissao", "data_de_admissao"],
  base_territorial: ["base_territorial", "base"],
  status: ["status", "situacao"],
  data_filiacao: ["data_filiacao", "filiacao", "data_de_filiacao"],
};

export async function importarCsv(_: ResultadoImportacao | undefined, form: FormData): Promise<ResultadoImportacao> {
  const { supabase, entidade } = await exigirEquipe(["admin", "secretaria"]);
  const arquivo = form.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: "Escolha um arquivo CSV." };
  if (arquivo.size > 10 * 1024 * 1024) return { erro: "Arquivo maior que 10 MB. Divida em partes." };

  const linhas = lerCsv(await arquivo.text());
  if (linhas.length < 2) return { erro: "O arquivo não tem linhas de dados." };

  const cab = linhas[0].map(normalizarCabecalho);
  const col: Record<string, number> = {};
  for (const [campo, nomes] of Object.entries(SINONIMOS)) {
    const i = cab.findIndex((c) => nomes.includes(c));
    if (i >= 0) col[campo] = i;
  }
  if (col.nome === undefined || col.cpf === undefined) return { erro: "A planilha precisa ter as colunas Nome e CPF." };

  const { data: existentes } = await supabase.from("associados").select("cpf").eq("entidade_id", entidade.id);
  const cpfsExistentes = new Set((existentes ?? []).map((e) => e.cpf as string));
  const { data: empresasDb } = await supabase.from("empresas").select("id, nome").eq("entidade_id", entidade.id);
  const empresas = new Map((empresasDb ?? []).map((e) => [String(e.nome).toLowerCase(), e.id as string]));

  const erros: { linha: number; motivo: string }[] = [];
  const validos: Record<string, unknown>[] = [];
  const vistos = new Set<string>();
  const validade = new Date();
  validade.setMonth(validade.getMonth() + entidade.validade_carteirinha_meses);

  for (let n = 1; n < linhas.length; n++) {
    const l = linhas[n];
    const v = (campo: string) => (col[campo] !== undefined ? (l[col[campo]] ?? "").trim() : "");
    const linha = n + 1;
    const nome = v("nome");
    const cpf = somenteDigitos(v("cpf")).padStart(11, "0");
    if (nome.length < 3) { erros.push({ linha, motivo: "Nome vazio ou muito curto" }); continue; }
    if (!cpfValido(cpf)) { erros.push({ linha, motivo: `CPF inválido (${v("cpf")})` }); continue; }
    if (cpfsExistentes.has(cpf)) { erros.push({ linha, motivo: "CPF já cadastrado" }); continue; }
    if (vistos.has(cpf)) { erros.push({ linha, motivo: "CPF repetido na planilha" }); continue; }

    const datas: Record<string, string | null> = {};
    let dataRuim = false;
    for (const c of ["data_nascimento", "data_admissao", "data_filiacao"]) {
      const d = lerData(v(c));
      if (d === "invalida") { erros.push({ linha, motivo: `Data inválida em ${c.replace("_", " ")} (${v(c)})` }); dataRuim = true; break; }
      datas[c] = d;
    }
    if (dataRuim) continue;

    const statusTxt = normalizarCabecalho(v("status"));
    const status = (STATUS_FILIACAO.includes(statusTxt as StatusFiliacao) ? statusTxt : "ativo") as StatusFiliacao;

    const empresaNome = v("empresa");
    let empresa_id: string | null = null;
    if (empresaNome) {
      empresa_id = empresas.get(empresaNome.toLowerCase()) ?? null;
      if (!empresa_id) {
        const { data } = await supabase.from("empresas").insert({ entidade_id: entidade.id, nome: empresaNome }).select("id").single();
        empresa_id = (data?.id as string) ?? null;
        if (empresa_id) empresas.set(empresaNome.toLowerCase(), empresa_id);
      }
    }

    const email = v("email").toLowerCase();
    vistos.add(cpf);
    validos.push({
      entidade_id: entidade.id,
      nome,
      cpf,
      rg: v("rg") || null,
      email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? email : null,
      telefone: somenteDigitos(v("telefone")) || null,
      cep: somenteDigitos(v("cep")).length === 8 ? somenteDigitos(v("cep")) : null,
      logradouro: v("logradouro") || null,
      numero_endereco: v("numero_endereco") || null,
      complemento: v("complemento") || null,
      bairro: v("bairro") || null,
      cidade: v("cidade") || null,
      uf: v("uf").toUpperCase().slice(0, 2) || null,
      empresa_id,
      cargo: v("cargo") || null,
      matricula: v("matricula") || null,
      base_territorial: v("base_territorial") || null,
      data_nascimento: datas.data_nascimento,
      data_admissao: datas.data_admissao,
      ...(datas.data_filiacao ? { data_filiacao: datas.data_filiacao } : {}),
      status,
      carteirinha_validade: validade.toISOString().slice(0, 10),
    });
  }

  let importados = 0;
  for (let i = 0; i < validos.length; i += 500) {
    const lote = validos.slice(i, i + 500);
    const { error } = await supabase.from("associados").insert(lote);
    if (error) {
      erros.push({ linha: 0, motivo: `Falha ao gravar o lote ${i / 500 + 1}: ${error.message}` });
    } else importados += lote.length;
  }

  revalidatePath("/painel/associados");
  return { importados, erros };
}
