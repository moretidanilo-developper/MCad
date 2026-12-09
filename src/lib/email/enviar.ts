import "server-only";
import nodemailer from "nodemailer";
import { MODO_DEMO } from "@/lib/demo/modo";
import { createAdminClient } from "@/lib/supabase/admin";

export interface ConfigSmtp {
  host: string;
  porta: number;
  seguranca: "ssl" | "starttls" | "nenhuma";
  usuario: string | null;
  senha: string | null;
  remetente_nome: string | null;
  remetente_email: string;
}

export interface Mensagem {
  para: string;
  assunto: string;
  texto: string;
  html?: string;
}

export type Envio = { ok: true; via: "cliente" | "plataforma" | "demo" } | { ok: false; motivo: "sem-smtp" | "falha"; detalhe?: string };

/** SMTP da administração do Mcad (variáveis de ambiente), usado quando o cliente ainda não configurou o dele. */
function smtpPlataforma(): ConfigSmtp | null {
  const host = process.env.SMTP_HOST;
  const remetente = process.env.SMTP_FROM_EMAIL;
  if (!host || !remetente) return null;
  return {
    host,
    porta: Number(process.env.SMTP_PORT ?? 587),
    seguranca: (process.env.SMTP_SECURE as ConfigSmtp["seguranca"]) ?? "starttls",
    usuario: process.env.SMTP_USER ?? null,
    senha: process.env.SMTP_PASSWORD ?? null,
    remetente_nome: process.env.SMTP_FROM_NAME ?? "Mcad",
    remetente_email: remetente,
  };
}

async function smtpCliente(entidadeId: string): Promise<ConfigSmtp | null> {
  const { data } = await createAdminClient().rpc("credenciais_email", { p_entidade: entidadeId });
  const c = Array.isArray(data) ? data[0] : data;
  return c?.host ? (c as ConfigSmtp) : null;
}

/** Há algum SMTP (do cliente ou da plataforma) para enviar? */
export async function temSmtp(entidadeId: string | null) {
  if (MODO_DEMO) return true;
  return !!smtpPlataforma() || (!!entidadeId && !!(await smtpCliente(entidadeId)));
}

export async function enviarPorSmtp(cfg: ConfigSmtp, m: Mensagem) {
  const transporte = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.porta,
    secure: cfg.seguranca === "ssl",
    requireTLS: cfg.seguranca === "starttls",
    auth: cfg.usuario ? { user: cfg.usuario, pass: cfg.senha ?? "" } : undefined,
    connectionTimeout: 15_000,
    greetingTimeout: 10_000,
  });
  await transporte.sendMail({
    from: cfg.remetente_nome ? { name: cfg.remetente_nome, address: cfg.remetente_email } : cfg.remetente_email,
    to: m.para,
    subject: m.assunto,
    text: m.texto,
    html: m.html,
  });
}

/**
 * Envia um e-mail do sistema pelo SMTP do cliente (entidade). Sem SMTP do cliente,
 * usa o SMTP da plataforma, se houver. Nunca lança erro: devolve o resultado.
 */
export async function enviarEmail(entidadeId: string | null, m: Mensagem): Promise<Envio> {
  if (MODO_DEMO) {
    console.info(`[demo] e-mail para ${m.para}: ${m.assunto}`);
    return { ok: true, via: "demo" };
  }
  const cliente = entidadeId ? await smtpCliente(entidadeId) : null;
  const cfg = cliente ?? smtpPlataforma();
  if (!cfg) return { ok: false, motivo: "sem-smtp" };
  try {
    await enviarPorSmtp(cfg, m);
    return { ok: true, via: cliente ? "cliente" : "plataforma" };
  } catch (e) {
    console.error("Falha no envio de e-mail", (e as Error).message);
    return { ok: false, motivo: "falha", detalhe: (e as Error).message };
  }
}
