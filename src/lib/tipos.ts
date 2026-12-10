export type StatusFiliacao = "ativo" | "inadimplente" | "desfiliado" | "aposentado";
export type StatusMensalidade = "aberta" | "paga" | "cancelada";

export const STATUS_FILIACAO: StatusFiliacao[] = ["ativo", "inadimplente", "desfiliado", "aposentado"];

export const ROTULO_STATUS: Record<StatusFiliacao, string> = {
  ativo: "Ativo",
  inadimplente: "Inadimplente",
  desfiliado: "Desfiliado",
  aposentado: "Aposentado",
};


export interface Entidade {
  id: string;
  nome: string;
  sigla: string | null;
  valor_mensalidade_padrao: number;
  dia_vencimento: number;
  meses_para_inadimplencia: number;
  validade_carteirinha_meses: number;
  cnpj?: string | null;
  ativo?: boolean;
  responsavel?: string | null;
  email_contato?: string | null;
  telefone_contato?: string | null;
  observacoes?: string | null;
  cor_primaria?: string;
  cor_cabecalho?: string;
  cor_secundaria?: string | null;
  tema?: "claro" | "escuro";
  logo?: string | null;
  portal_acesso?: "codigo" | "nascimento";
}

export interface Empresa {
  id: string;
  nome: string;
  cnpj: string | null;
}

export interface Associado {
  id: string;
  entidade_id: string;
  user_id: string | null;
  numero: number;
  nome: string;
  cpf: string;
  rg: string | null;
  data_nascimento: string | null;
  email: string | null;
  telefone: string | null;
  telefone_confirmado?: string | null;
  telefone_confirmado_em?: string | null;
  cep: string | null;
  logradouro: string | null;
  numero_endereco: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  empresa_id: string | null;
  cargo: string | null;
  matricula: string | null;
  data_admissao: string | null;
  base_territorial: string | null;
  status: StatusFiliacao;
  data_filiacao: string;
  valor_mensalidade: number | null;
  isento: boolean;
  foto_path: string | null;
  foto_atualizada_em?: string | null;
  dados_confirmados_em?: string | null;
  carteirinha_emitida_em?: string | null;
  carteirinha_token: string;
  carteirinha_validade: string | null;
  criado_em: string;
  atualizado_em: string;
}

export interface Mensalidade {
  id: string;
  associado_id: string;
  competencia: string;
  valor: number;
  vencimento: string;
  status: StatusMensalidade;
  pago_em: string | null;
  valor_pago: number | null;
  forma_pagamento: string | null;
}

export type Resultado = { ok?: boolean; erro?: string; msg?: string; senha?: string; aviso?: string; cliente?: string } | undefined;
