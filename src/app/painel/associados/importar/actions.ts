"use server";
import { revalidatePath } from "next/cache";
import { exigirEquipe } from "@/lib/auth";
import { cpfValido, somenteDigitos } from "@/lib/cpf";
import { lerData, normalizarCabecalho } from "@/lib/csv";
import { STATUS_FILIACAO, type StatusFiliacao } from "@/lib/tipos";

export type ResultadoLote = {
  importados: number;
  atualizados: number;
  erros: { linha: number; motivo: string }[];
  erro?: string;
};

/** Até 500 linhas por chamada; a planilha é lida no navegador e enviada em partes. */
export type EntradaLote = {
  cabecalho: string[];
  /** [número da linha na planilha, células] */
  linhas: [number, string[]][];
  atualizar: boolean;
};

// Nomes de coluna aceitos (após normalização) para cada campo
const SINONIMOS: Record<string, string[]> = {
  nome: ["nome", "nome_completo", "associado"],
  cpf: ["cpf"],
  rg: ["rg", "identidade"],
  data_nascimento: ["data_nascimento", "nascimento", "data_de_nascimento", "dt_nascimento", "data_nasc", "dt_nasc", "nasc", "data_de_nasc", "dt_nascto", "aniversario"],
  email: ["email", "e_mail"],
  telefone: ["telefone", "celular", "fone", "whatsapp"],
  cep: ["cep"],
  logradouro: ["logradouro", "endereco", "rua"],
  numero_endereco: ["numero", "numero_endereco", "n"],
  complemento: ["complemento"],
  bairro: ["bairro"],
  cidade: ["cidade", "municipio"],
  uf: ["uf", "estado"],
  empresa: ["empresa", "empregador", "empresa_orgao", "orgao", "empresa_ou_orgao", "orgao_empresa", "lotacao"],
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

const LIMITE_LOTE = 500;

function colunas(cabecalho: string[]) {
  const cab = cabecalho.map(normalizarCabecalho);
  const col: Record<string, number> = {};
  for (const [campo, nomes] of Object.entries(SINONIMOS)) {
    const i = cab.findIndex((c) => nomes.includes(c));
    if (i >= 0) col[campo] = i;
  }
  return col;
}

/** Confere o cabeçalho antes de começar o envio. */
export async function conferirCabecalho(cabecalho: string[], atualizar: boolean): Promise<{ erro?: string }> {
  const { pode } = await exigirEquipe("associados.importar");
  if (atualizar && !pode("associados.editar")) return { erro: "Seu perfil não pode alterar cadastros. Desmarque a atualização." };
  if (!Array.isArray(cabecalho) || colunas(cabecalho.map(String)).cpf === undefined) return { erro: "A planilha precisa ter a coluna CPF." };
  return {};
}

export async function importarLote(entrada: EntradaLote): Promise<ResultadoLote> {
  const vazio: ResultadoLote = { importados: 0, atualizados: 0, erros: [] };
  const { supabase, entidade, pode } = await exigirEquipe("associados.importar");
  const { cabecalho, linhas, atualizar } = entrada ?? {};
  if (!Array.isArray(cabecalho) || !Array.isArray(linhas) || linhas.length > LIMITE_LOTE) return { ...vazio, erro: "Lote inválido." };
  if (atualizar && !pode("associados.editar")) return { ...vazio, erro: "Seu perfil não pode alterar cadastros. Desmarque a atualização." };
  const col = colunas(cabecalho.map(String));
  if (col.cpf === undefined) return { ...vazio, erro: "A planilha precisa ter a coluna CPF." };

  const cpfsLote = linhas.map(([, l]) => somenteDigitos(String(l?.[col.cpf] ?? "")).padStart(11, "0")).filter(cpfValido);
  const cpfsExistentes = new Set<string>();
  if (cpfsLote.length) {
    const { data, error } = await supabase.from("associados").select("cpf").eq("entidade_id", entidade.id).in("cpf", cpfsLote);
    if (error) return { ...vazio, erro: `Falha ao consultar cadastros: ${error.message}` };
    for (const e of data ?? []) cpfsExistentes.add(e.cpf as string);
  }
  const { data: empresasDb } = await supabase.from("empresas").select("id, nome").eq("entidade_id", entidade.id);
  const empresas = new Map((empresasDb ?? []).map((e) => [String(e.nome).toLowerCase(), e.id as string]));

  const erros: { linha: number; motivo: string }[] = [];
  const novos: Record<string, unknown>[] = [];
  const novosLinhas: number[] = [];
  const alteracoes: Record<string, unknown>[] = [];
  const vistos = new Set<string>();
  const validade = new Date();
  validade.setMonth(validade.getMonth() + entidade.validade_carteirinha_meses);
  const podeCriar = pode("associados.criar");

  for (const [linha, celulas] of linhas) {
    const l = Array.isArray(celulas) ? celulas.map((c) => String(c ?? "")) : [];
    const v = (campo: string) => (col[campo] !== undefined ? (l[col[campo]] ?? "").trim() : "");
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
      novosLinhas.push(linha);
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
  if (novos.length) {
    const { error } = await supabase.from("associados").insert(novos);
    if (error) erros.push({ linha: novosLinhas[0], motivo: `Falha ao incluir as linhas ${novosLinhas[0]} a ${novosLinhas.at(-1)}: ${error.message}` });
    else importados = novos.length;
  }

  let atualizados = 0;
  if (alteracoes.length) {
    const { data, error } = await supabase.rpc("atualizar_associados_em_massa", { p_entidade: entidade.id, p_linhas: alteracoes });
    if (error) erros.push({ linha: 0, motivo: `Falha ao atualizar um lote: ${error.message}` });
    else atualizados = Number(data ?? 0);
  }

  return { importados, atualizados, erros };
}

/** Chamado no fim do envio para atualizar a lista. */
export async function concluirImportacao() {
  await exigirEquipe("associados.importar");
  revalidatePath("/painel/associados");
}
