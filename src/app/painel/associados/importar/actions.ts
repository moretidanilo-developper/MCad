"use server";
import { revalidatePath } from "next/cache";
import { exigirEquipe } from "@/lib/auth";
import { cpfValido, somenteDigitos } from "@/lib/cpf";
import { lerData, normalizarCabecalho } from "@/lib/csv";
import { buscarTodos, lerPlanilha } from "@/lib/planilha";
import { STATUS_FILIACAO, type StatusFiliacao } from "@/lib/tipos";

export type ResultadoImportacao = {
  importados?: number;
  atualizados?: number;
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
  valor_mensalidade: ["mensalidade", "mensalidade_r", "valor_mensalidade", "valor_da_mensalidade"],
  isento: ["isento", "isento_de_mensalidade"],
};

const SIM = ["sim", "s", "x", "true", "1", "verdadeiro"];
const NAO = ["nao", "n", "false", "0", "falso"];

export async function importarCsv(_: ResultadoImportacao | undefined, form: FormData): Promise<ResultadoImportacao> {
  const { supabase, entidade, pode } = await exigirEquipe("associados.importar");
  const arquivo = form.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: "Escolha a planilha (.xlsx ou .csv)." };
  if (arquivo.size > 15 * 1024 * 1024) return { erro: "Arquivo maior que 15 MB. Divida em partes." };
  const atualizar = form.get("atualizar") === "on";
  if (atualizar && !pode("associados.editar")) return { erro: "Seu perfil não pode alterar cadastros. Desmarque a atualização." };

  let linhas: string[][];
  try {
    linhas = await lerPlanilha(arquivo);
  } catch {
    return { erro: "Não foi possível ler o arquivo. Use .xlsx ou .csv." };
  }
  if (linhas.length < 2) return { erro: "O arquivo não tem linhas de dados." };
  if (linhas.length > 10001) return { erro: "Máximo de 10.000 linhas por arquivo. Divida em partes." };

  const cab = linhas[0].map(normalizarCabecalho);
  const col: Record<string, number> = {};
  for (const [campo, nomes] of Object.entries(SINONIMOS)) {
    const i = cab.findIndex((c) => nomes.includes(c));
    if (i >= 0) col[campo] = i;
  }
  if (col.cpf === undefined) return { erro: "A planilha precisa ter a coluna CPF." };

  const existentes = await buscarTodos<{ cpf: string }>((de, ate) =>
    supabase.from("associados").select("cpf").eq("entidade_id", entidade.id).order("cpf").range(de, ate),
  );
  const cpfsExistentes = new Set(existentes.map((e) => e.cpf));
  const { data: empresasDb } = await supabase.from("empresas").select("id, nome").eq("entidade_id", entidade.id);
  const empresas = new Map((empresasDb ?? []).map((e) => [String(e.nome).toLowerCase(), e.id as string]));

  const erros: { linha: number; motivo: string }[] = [];
  const novos: Record<string, unknown>[] = [];
  const alteracoes: Record<string, unknown>[] = [];
  const vistos = new Set<string>();
  const validade = new Date();
  validade.setMonth(validade.getMonth() + entidade.validade_carteirinha_meses);
  const podeCriar = pode("associados.criar");

  for (let n = 1; n < linhas.length; n++) {
    const l = linhas[n];
    const v = (campo: string) => (col[campo] !== undefined ? (l[col[campo]] ?? "").trim() : "");
    const linha = n + 1;
    const nome = v("nome");
    const cpf = somenteDigitos(v("cpf")).padStart(11, "0");
    if (!cpfValido(cpf)) { erros.push({ linha, motivo: `CPF inválido (${v("cpf")})` }); continue; }
    if (vistos.has(cpf)) { erros.push({ linha, motivo: "CPF repetido na planilha" }); continue; }
    const existe = cpfsExistentes.has(cpf);
    if (existe && !atualizar) { erros.push({ linha, motivo: "CPF já cadastrado (marque a opção de atualizar para alterar os dados)" }); continue; }
    if (!existe && !podeCriar) { erros.push({ linha, motivo: "CPF não cadastrado e seu perfil não pode incluir associados" }); continue; }
    if (!existe && nome.length < 3) { erros.push({ linha, motivo: "Nome vazio ou muito curto" }); continue; }

    const datas: Record<string, string | null> = {};
    let dataRuim = false;
    for (const c of ["data_nascimento", "data_admissao", "data_filiacao"]) {
      const d = lerData(v(c));
      if (d === "invalida") { erros.push({ linha, motivo: `Data inválida em ${c.replaceAll("_", " ")} (${v(c)})` }); dataRuim = true; break; }
      datas[c] = d;
    }
    if (dataRuim) continue;

    const statusTxt = normalizarCabecalho(v("status"));
    const status = STATUS_FILIACAO.includes(statusTxt as StatusFiliacao) ? (statusTxt as StatusFiliacao) : null;
    if (statusTxt && !status) { erros.push({ linha, motivo: `Situação desconhecida (${v("status")})` }); continue; }

    const valorTxt = v("valor_mensalidade").replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
    const valor = valorTxt ? Number(valorTxt) : null;
    if (valor !== null && !(valor >= 0)) { erros.push({ linha, motivo: `Mensalidade inválida (${v("valor_mensalidade")})` }); continue; }
    const isentoTxt = normalizarCabecalho(v("isento"));
    const isento = SIM.includes(isentoTxt) ? true : NAO.includes(isentoTxt) ? false : null;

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
    const cep = somenteDigitos(v("cep")).padStart(v("cep") ? 8 : 0, "0");
    const comuns = {
      nome: nome || null,
      email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? email : null,
      telefone: somenteDigitos(v("telefone")) || null,
      cep: cep.length === 8 ? cep : null,
      logradouro: v("logradouro") || null,
      numero_endereco: v("numero_endereco") || null,
      complemento: v("complemento") || null,
      bairro: v("bairro") || null,
      cidade: v("cidade") || null,
      uf: v("uf").toUpperCase().slice(0, 2) || null,
      empresa_id,
      cargo: v("cargo") || null,
      base_territorial: v("base_territorial") || null,
      data_nascimento: datas.data_nascimento,
      data_admissao: datas.data_admissao,
      data_filiacao: datas.data_filiacao,
      valor_mensalidade: valor,
      isento,
      status,
    };
    vistos.add(cpf);

    if (existe) {
      // CPF, RG, matrícula e códigos do sistema não mudam por planilha
      alteracoes.push({ cpf, ...comuns });
    } else {
      const { data_filiacao, isento: isentoNovo, status: statusNovo, ...resto } = comuns;
      novos.push({
        entidade_id: entidade.id,
        cpf,
        ...resto,
        nome,
        rg: v("rg") || null,
        matricula: v("matricula") || null,
        ...(data_filiacao ? { data_filiacao } : {}),
        isento: isentoNovo ?? false,
        status: statusNovo ?? "ativo",
        carteirinha_validade: validade.toISOString().slice(0, 10),
      });
    }
  }

  let importados = 0;
  for (let i = 0; i < novos.length; i += 500) {
    const lote = novos.slice(i, i + 500);
    const { error } = await supabase.from("associados").insert(lote);
    if (error) erros.push({ linha: 0, motivo: `Falha ao incluir o lote ${i / 500 + 1}: ${error.message}` });
    else importados += lote.length;
  }

  let atualizados = 0;
  for (let i = 0; i < alteracoes.length; i += 2000) {
    const lote = alteracoes.slice(i, i + 2000);
    const { data, error } = await supabase.rpc("atualizar_associados_em_massa", { p_entidade: entidade.id, p_linhas: lote });
    if (error) erros.push({ linha: 0, motivo: `Falha ao atualizar o lote ${i / 2000 + 1}: ${error.message}` });
    else atualizados += Number(data ?? 0);
  }

  revalidatePath("/painel/associados");
  return { importados, atualizados, erros };
}
