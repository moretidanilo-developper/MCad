/* Dados fictícios para o modo demonstração. Nomes e CPFs são inventados. */
import { PERFIS_PADRAO } from "@/lib/permissoes";

export const ENTIDADE_ID = "11111111-1111-4111-8111-111111111111";

export const USUARIOS_EQUIPE = {
  admin: { id: "00000000-0000-4000-8000-0000000000a1", nome: "Ana Administradora" },
  diretoria: { id: "00000000-0000-4000-8000-0000000000a2", nome: "Carlos Presidente" },
  secretaria: { id: "00000000-0000-4000-8000-0000000000a3", nome: "Beatriz Secretaria" },
  financeiro: { id: "00000000-0000-4000-8000-0000000000a4", nome: "Diego Tesoureiro" },
  atendimento: { id: "00000000-0000-4000-8000-0000000000a5", nome: "Eva Atendente" },
} as const;

export const USUARIO_ASSOCIADO = "00000000-0000-4000-8000-0000000000b1";
export const USUARIO_PLATAFORMA = "00000000-0000-4000-8000-0000000000f1";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Linha = Record<string, any>;
export type Banco = Record<string, Linha[]>;

let seq = 0;
const uuid = () => {
  seq++;
  const h = seq.toString(16).padStart(12, "0");
  return `aaaaaaaa-0000-4000-8000-${h}`;
};

function gerarCpf(n: number) {
  const base = String(100000000 + n * 7919).slice(0, 9).split("").map(Number);
  const dv = (arr: number[]) => {
    const s = arr.reduce((t, d, i) => t + d * (arr.length + 1 - i), 0);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  const d1 = dv(base);
  const d2 = dv([...base, d1]);
  return [...base, d1, d2].join("");
}

const NOMES = [
  "João Pereira da Silva", "Maria Aparecida Santos", "José Carlos Oliveira", "Ana Paula Souza", "Antônio Ferreira Lima",
  "Francisca Rodrigues", "Paulo Roberto Costa", "Juliana Almeida", "Marcos Vinícius Gomes", "Fernanda Ribeiro",
  "Luiz Henrique Martins", "Patrícia Carvalho", "Rafael Araújo", "Camila Rocha", "Ricardo Barbosa",
  "Aline Cardoso", "Eduardo Teixeira", "Simone Mendes", "Rodrigo Nascimento", "Luciana Moreira",
  "Sérgio Correia", "Vanessa Pinto", "André Luiz Monteiro", "Cristiane Dias", "Fábio Nunes",
  "Daniela Freitas", "Gustavo Batista", "Tatiane Vieira", "Leandro Castro", "Priscila Moura",
  "Roberto Campos", "Adriana Lopes", "Márcio Fernandes", "Elaine Duarte", "Thiago Ramos",
  "Renata Cavalcanti", "Wagner Azevedo", "Sandra Machado", "Diego Farias", "Kátia Rezende",
];

const EMPRESAS = ["Metalúrgica Horizonte Ltda", "Indústria Paulista de Autopeças", "Fundição Vale Verde", "Usinagem Precisa S.A."];
const CARGOS = ["Operador de máquinas", "Soldador", "Torneiro mecânico", "Auxiliar de produção", "Eletricista industrial", "Inspetor de qualidade"];
const BAIRROS: [string, string, string][] = [
  ["Centro", "São Bernardo do Campo", "09715-000"], ["Rudge Ramos", "São Bernardo do Campo", "09635-000"],
  ["Vila Assunção", "Santo André", "09030-000"], ["Jardim do Mar", "São Bernardo do Campo", "09750-000"],
  ["Centro", "Diadema", "09910-000"], ["Santa Paula", "São Caetano do Sul", "09541-000"],
];

function mesesAtras(n: number) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - n);
  return d.toISOString().slice(0, 10);
}

export function criarBanco(): Banco {
  const agora = new Date().toISOString();
  const entidades = [
    {
      id: ENTIDADE_ID, nome: "Sindicato dos Trabalhadores Metalúrgicos do ABC (demonstração)", sigla: "SINDMETAL DEMO",
      cnpj: "11222333000181", logo_path: null, valor_mensalidade_padrao: 35, dia_vencimento: 10, meses_para_inadimplencia: 2,
      validade_carteirinha_meses: 12, criado_em: agora, ativo: true, responsavel: "Carlos Presidente",
      email_contato: "contato@sindmetal.demo", telefone_contato: "(11) 4000-0000", observacoes: null,
      cor_primaria: "#1d4ed8", cor_cabecalho: "#ffffff", cor_secundaria: null, tema: "claro", logo: null, portal_acesso: "nascimento",
    },
  ];
  const perfis_acesso: Linha[] = PERFIS_PADRAO.map((p) => ({
    id: uuid(), entidade_id: ENTIDADE_ID, nome: p.nome, descricao: p.descricao, administrador: !!p.administrador,
    permissoes: [...p.permissoes], criado_em: agora,
  }));
  perfis_acesso.push({
    id: uuid(), entidade_id: ENTIDADE_ID, nome: "Atendimento (somente consulta)", descricao: "Consulta cadastros para atender no balcão, sem editar",
    administrador: false, permissoes: ["associados.ver", "solicitacoes.ver"], criado_em: agora,
  });
  const perfilPorPapel: Record<string, string> = { admin: "Administrador", diretoria: "Diretoria", secretaria: "Secretaria", financeiro: "Financeiro", atendimento: "Atendimento (somente consulta)" };
  const membros_equipe = Object.entries(USUARIOS_EQUIPE).map(([papel, u]) => ({
    id: uuid(), entidade_id: ENTIDADE_ID, user_id: u.id, nome: u.nome, email: `${papel}@demo.mcad`,
    perfil_id: perfis_acesso.find((p) => p.nome === perfilPorPapel[papel])!.id, ativo: true, criado_em: agora,
  }));
  const empresas = EMPRESAS.map((nome, i) => ({
    id: uuid(), entidade_id: ENTIDADE_ID, nome, cnpj: `1234567800010${i}`, criado_em: agora,
  }));

  const validade = new Date();
  validade.setMonth(validade.getMonth() + 9);

  const associados = NOMES.map((nome, i) => {
    const [bairro, cidade, cep] = BAIRROS[i % BAIRROS.length];
    const status = i === 3 || i === 17 ? "inadimplente" : i === 25 ? "aposentado" : i === 33 ? "desfiliado" : "ativo";
    const primeiro = nome.split(" ")[0].normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    return {
      id: uuid(), entidade_id: ENTIDADE_ID, user_id: i === 0 ? USUARIO_ASSOCIADO : null, numero: i + 1, nome,
      cpf: gerarCpf(i + 1), rg: `${20 + i}.${345 + i}.678-${i % 9}`,
      data_nascimento: `${1965 + (i % 30)}-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 27) + 1).padStart(2, "0")}`,
      email: `${primeiro}.demo${i + 1}@exemplo.com.br`, telefone: `1198${String(7654321 + i * 13).slice(0, 7)}`,
      cep: cep.replace("-", ""), logradouro: `Rua das Indústrias`, numero_endereco: String(100 + i * 7), complemento: i % 4 === 0 ? "Apto 12" : null,
      bairro, cidade, uf: "SP", empresa_id: empresas[i % empresas.length].id, cargo: CARGOS[i % CARGOS.length],
      matricula: String(5000 + i * 3), data_admissao: `${2008 + (i % 15)}-03-01`, base_territorial: "ABC Paulista",
      status, data_filiacao: `${2012 + (i % 12)}-0${(i % 9) + 1}-15`, valor_mensalidade: null, isento: i === 25,
      foto_path: i % 3 === 0 ? `demo:${nome}` : null, carteirinha_token: uuid(),
      carteirinha_validade: validade.toISOString().slice(0, 10), anonimizado_em: null, criado_em: agora, atualizado_em: agora,
    };
  });

  const historico_status = associados.flatMap((a) => {
    const h: Linha[] = [{ id: uuid(), associado_id: a.id, status_anterior: null, status_novo: "ativo", motivo: "Cadastro inicial", alterado_por: null, alterado_em: `${a.data_filiacao}T12:00:00Z` }];
    if (a.status !== "ativo")
      h.push({ id: uuid(), associado_id: a.id, status_anterior: "ativo", status_novo: a.status,
        motivo: a.status === "inadimplente" ? "Automático: 3 ou mais mensalidades vencidas" : a.status === "aposentado" ? "Aposentadoria" : "Pedido do associado",
        alterado_por: null, alterado_em: agora });
    return h;
  });

  // Últimos 4 meses de mensalidades
  const hoje = new Date().toISOString().slice(0, 10);
  const mensalidades: Linha[] = [];
  for (let m = 3; m >= 0; m--) {
    const comp = mesesAtras(m);
    const venc = comp.slice(0, 8) + "10";
    associados.forEach((a, i) => {
      if (a.isento || a.status === "desfiliado" || a.status === "aposentado") return;
      const devedor = a.status === "inadimplente" || (i % 7 === 5 && m <= 1);
      const paga = !devedor && venc < hoje;
      mensalidades.push({
        id: uuid(), entidade_id: ENTIDADE_ID, associado_id: a.id, competencia: comp, valor: 35, vencimento: venc,
        status: paga ? "paga" : "aberta", pago_em: paga ? venc : null, valor_pago: paga ? 35 : null,
        forma_pagamento: paga ? (i % 2 ? "Desconto em folha" : "PIX") : null, baixado_por: null, observacao: null, criado_em: agora,
      });
    });
  }

  const solicitacoes_alteracao = [
    { id: uuid(), entidade_id: ENTIDADE_ID, associado_id: associados[4].id, campos: { cargo: "Supervisor de produção", matricula: "7788" }, status: "pendente", observacao: null, criado_em: agora, revisado_por: null, revisado_em: null },
    { id: uuid(), entidade_id: ENTIDADE_ID, associado_id: associados[9].id, campos: { nome: "Fernanda Ribeiro Alves" }, status: "pendente", observacao: null, criado_em: agora, revisado_por: null, revisado_em: null },
  ];

  const termoId = uuid();
  const termos_privacidade = [
    {
      id: termoId, entidade_id: ENTIDADE_ID, versao: 1, publicado_em: agora,
      texto:
        "TERMO DE PRIVACIDADE (exemplo)\n\nO Sindicato trata seus dados pessoais, incluindo a informação de filiação sindical, para gerir sua filiação, cobrar mensalidades, emitir a credencial e prestar os serviços aos associados.\n\nSeus dados não são vendidos nem compartilhados com terceiros, exceto quando exigido por lei ou para executar serviços contratados pelo Sindicato.\n\nVocê pode, a qualquer momento, ver, corrigir, pedir cópia, anonimização ou exclusão dos seus dados pelo portal.\n\nEncarregado de dados (DPO): dpo@exemplo.org.br",
    },
  ];

  const auditoria = [
    { id: 1, entidade_id: ENTIDADE_ID, user_id: USUARIOS_EQUIPE.secretaria.id, acao: "visualizacao", tabela: "associados", registro_id: associados[0].id, detalhes: null, ip: null, criado_em: agora },
    { id: 2, entidade_id: ENTIDADE_ID, user_id: USUARIOS_EQUIPE.diretoria.id, acao: "exportacao", tabela: "associados", registro_id: null, detalhes: { quantidade: 40 }, ip: null, criado_em: agora },
  ];

  return {
    entidades, perfis_acesso, membros_equipe, empresas, associados, historico_status, solicitacoes_alteracao, mensalidades,
    termos_privacidade, consentimentos: [], solicitacoes_titular: [], auditoria, config_email: [], campanhas_recadastramento: [], campanha_envios: [],
    config_mensageria: [{ entidade_id: ENTIDADE_ID, canal: "whatsapp", provedor: "whatsapp_meta", parametros: { phone_number_id: "000000000000000", modelo: "codigo_verificacao", idioma: "pt_BR" }, token_secret_id: "demo", testado_em: null, atualizado_em: agora, atualizado_por: null }],
    codigos_telefone: [] as Record<string, unknown>[],
    config_aniversario: [] as Record<string, unknown>[],
    envios_aniversario: [] as Record<string, unknown>[],
    superadmins: [{ user_id: USUARIO_PLATAFORMA, nome: "Administração Mdeploy", email: "plataforma@demo.mcad", ativo: true, criado_em: agora }],
  };
}
