/**
 * Provedores de envio de código por WhatsApp ou SMS.
 * Para incluir um provedor novo: acrescente aqui (campos da tela) e em enviar.ts (chamada à API).
 */
export type Canal = "whatsapp" | "sms";

export interface CampoProvedor {
  chave: string;
  rotulo: string;
  ajuda?: string;
  padrao?: string;
  obrigatorio?: boolean;
}

export interface Provedor {
  id: string;
  canal: Canal;
  nome: string;
  custo: string;
  descricao: string;
  rotuloToken: string;
  campos: CampoProvedor[];
}

export const PROVEDORES: Provedor[] = [
  {
    id: "whatsapp_meta",
    canal: "whatsapp",
    nome: "WhatsApp oficial (Meta Cloud API)",
    custo: "cerca de R$ 0,04 por código (mensagem de autenticação)",
    descricao:
      "Precisa de uma conta do WhatsApp Business na Meta, com um número próprio e um modelo de mensagem da categoria Autenticação aprovado (botão Copiar código).",
    rotuloToken: "Token de acesso permanente (usuário do sistema)",
    campos: [
      { chave: "phone_number_id", rotulo: "ID do número de telefone", ajuda: "WhatsApp Manager > Configuração da API.", obrigatorio: true },
      { chave: "modelo", rotulo: "Nome do modelo de autenticação", padrao: "codigo_verificacao", obrigatorio: true },
      { chave: "idioma", rotulo: "Idioma do modelo", padrao: "pt_BR", obrigatorio: true },
    ],
  },
  {
    id: "sms_mobizon",
    canal: "sms",
    nome: "SMS Mobizon",
    custo: "cerca de R$ 0,06 por SMS (o mais barato pesquisado)",
    descricao: "Conta em mobizon.com.br com saldo. A chave de API fica em Configurações > API do painel deles.",
    rotuloToken: "Chave de API",
    campos: [{ chave: "remetente", rotulo: "Assinatura do remetente (opcional)", ajuda: "Precisa estar aprovada na Mobizon. Em branco usa a padrão." }],
  },
  {
    id: "sms_comtele",
    canal: "sms",
    nome: "SMS Comtele",
    custo: "de R$ 0,07 a R$ 0,12 por SMS, conforme o pacote",
    descricao: "Conta em comtele.com.br com saldo. A chave (auth-key) fica no painel, em Integrações/API.",
    rotuloToken: "Chave de API (auth-key)",
    campos: [{ chave: "remetente", rotulo: "Remetente", padrao: "Mcad", ajuda: "Nome que identifica o envio no painel da Comtele." }],
  },
];

export const provedor = (id: string | null | undefined) => PROVEDORES.find((p) => p.id === id);

/** Celular brasileiro em formato internacional, só dígitos (ex.: 5511912345678). */
export function telefoneInternacional(telefone: string): string | null {
  const d = telefone.replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) return "55" + d;
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) return d;
  return null;
}

/** Mostra só o fim do número: (11) •••••-5678 */
export function telefoneMascarado(telefone: string): string {
  const d = telefone.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  return d.length >= 10 ? `(${d.slice(0, 2)}) •••••-${d.slice(-4)}` : "•••";
}
