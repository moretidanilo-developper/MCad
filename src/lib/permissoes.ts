/**
 * Catálogo de permissões do Mcad. Cada perfil de acesso guarda uma lista
 * destas chaves ("modulo.acao"). A mesma lista é conferida no banco (RLS).
 */
export const MODULOS = [
  {
    id: "associados",
    nome: "Associados",
    descricao: "Cadastro de associados",
    acoes: [
      { id: "ver", nome: "Ver" },
      { id: "criar", nome: "Cadastrar" },
      { id: "editar", nome: "Editar" },
      { id: "importar", nome: "Importar planilha" },
      { id: "exportar", nome: "Exportar lista" },
    ],
  },
  {
    id: "situacao",
    nome: "Situação de filiação",
    descricao: "Mudar entre ativo, inadimplente, aposentado e desfiliado",
    acoes: [
      { id: "alterar", nome: "Alterar situação" },
      { id: "desfiliar", nome: "Desfiliar" },
    ],
  },
  {
    id: "carteirinha",
    nome: "Credencial",
    descricao: "Emitir credenciais, foto e validade",
    acoes: [{ id: "gerir", nome: "Emitir credencial, enviar foto e renovar" }],
  },
  {
    id: "solicitacoes",
    nome: "Atualizações do portal",
    descricao: "Mudanças enviadas pelo próprio associado",
    acoes: [
      { id: "ver", nome: "Ver" },
      { id: "aprovar", nome: "Aprovar ou rejeitar" },
    ],
  },
  {
    id: "mensalidades",
    nome: "Mensalidades",
    descricao: "Cobranças e pagamentos",
    acoes: [
      { id: "ver", nome: "Ver" },
      { id: "gerar", nome: "Gerar cobranças" },
      { id: "baixar", nome: "Dar baixa e cancelar" },
      { id: "exportar", nome: "Exportar" },
    ],
  },
  {
    id: "lgpd",
    nome: "Pedidos LGPD",
    descricao: "Cópia, exclusão e anonimização pedidas pelo associado",
    acoes: [{ id: "tratar", nome: "Ver e responder" }],
  },
  {
    id: "equipe",
    nome: "Usuários e perfis",
    descricao: "Criar usuários e definir permissões",
    acoes: [{ id: "gerir", nome: "Gerenciar" }],
  },
  {
    id: "configuracoes",
    nome: "Configurações",
    descricao: "Regras do sindicato e termo de privacidade",
    acoes: [{ id: "editar", nome: "Editar" }],
  },
  {
    id: "auditoria",
    nome: "Auditoria",
    descricao: "Quem viu, alterou ou exportou dados",
    acoes: [{ id: "ver", nome: "Ver" }],
  },
] as const;

type Modulo = (typeof MODULOS)[number];
export type Permissao = { [M in Modulo as M["id"]]: `${M["id"]}.${M["acoes"][number]["id"]}` }[Modulo["id"]];

export const TODAS_PERMISSOES = MODULOS.flatMap((m) => m.acoes.map((a) => `${m.id}.${a.id}`)) as Permissao[];

export const ehPermissao = (v: string): v is Permissao => (TODAS_PERMISSOES as string[]).includes(v);

/** Perfis criados automaticamente para cada sindicato (podem ser editados). */
export const PERFIS_PADRAO: { nome: string; descricao: string; administrador?: boolean; permissoes: Permissao[] }[] = [
  { nome: "Administrador", descricao: "Acesso total, inclusive usuários e permissões", administrador: true, permissoes: TODAS_PERMISSOES },
  {
    nome: "Diretoria",
    descricao: "Consulta tudo, aprova desfiliações e exporta relatórios",
    permissoes: ["associados.ver", "associados.exportar", "situacao.alterar", "situacao.desfiliar", "mensalidades.ver", "mensalidades.exportar", "solicitacoes.ver"],
  },
  {
    nome: "Secretaria",
    descricao: "Cadastra e mantém associados, valida atualizações do portal",
    permissoes: ["associados.ver", "associados.criar", "associados.editar", "associados.importar", "associados.exportar", "situacao.alterar", "carteirinha.gerir", "solicitacoes.ver", "solicitacoes.aprovar"],
  },
  {
    nome: "Financeiro",
    descricao: "Gera cobranças, dá baixa em pagamentos e acompanha inadimplência",
    permissoes: ["associados.ver", "situacao.alterar", "mensalidades.ver", "mensalidades.gerar", "mensalidades.baixar", "mensalidades.exportar"],
  },
];
