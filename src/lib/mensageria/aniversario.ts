import "server-only";
import { telefoneInternacional } from "./provedores";

/** Credenciais e modelo da mensagem de aniversário (vindas de mcad.credenciais_aniversario). */
export interface ConfigAniversario {
  ativo: boolean;
  texto: string;
  modelo_nome: string | null;
  idioma: string;
  modelo_status: "rascunho" | "em_analise" | "aprovado" | "rejeitado";
  phone_number_id: string | null;
  waba_id: string | null;
  token: string | null;
}

const GRAPH = "https://graph.facebook.com/v23.0";

async function graph(cfg: ConfigAniversario, caminho: string, init?: RequestInit) {
  if (!cfg.token) throw new Error("Falta o token de acesso do WhatsApp.");
  const r = await fetch(`${GRAPH}/${caminho}`, {
    ...init,
    headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(15_000),
  });
  const corpo = (await r.json().catch(() => null)) as Record<string, unknown> | null;
  if (!r.ok) {
    const e = corpo?.error as { error_user_msg?: string; message?: string } | undefined;
    throw new Error(e?.error_user_msg || e?.message || `A Meta respondeu ${r.status}`);
  }
  return corpo;
}

/** Confere o texto escrito pelo cliente e converte {nome} na variável {{1}} do modelo da Meta. */
export function validarTexto(texto: string): { corpo?: string; erro?: string } {
  const t = texto.trim();
  if (t.length < 10) return { erro: "Escreva a mensagem (pelo menos 10 caracteres)." };
  if (t.length > 900) return { erro: "Mensagem longa demais (até 900 caracteres)." };
  const outras = t.replace(/\{nome\}/g, "").match(/\{[^}]*\}/);
  if (outras) return { erro: `Use só a variável {nome}. Remova ${outras[0]}.` };
  if (/^\{nome\}/.test(t) || /\{nome\}[.!?…]*$/.test(t)) return { erro: "A Meta não aceita a mensagem começando ou terminando com {nome}. Coloque um texto antes e depois." };
  if (/\n{3,}/.test(t)) return { erro: "Evite mais de uma linha em branco seguida." };
  return { corpo: t.replace(/\{nome\}/g, "{{1}}") };
}

export const usaNome = (texto: string) => texto.includes("{nome}");

/** Envia o texto para aprovação como modelo da categoria Marketing. Devolve o nome do modelo. */
export async function criarModelo(cfg: ConfigAniversario, texto: string) {
  if (!cfg.waba_id) throw new Error("Informe o ID da conta do WhatsApp Business (WABA).");
  const { corpo, erro } = validarTexto(texto);
  if (erro || !corpo) throw new Error(erro);
  const nome = `aniversario_${Date.now().toString(36)}`;
  const body: Record<string, unknown> = { type: "BODY", text: corpo };
  if (usaNome(texto)) body.example = { body_text: [["Maria"]] };
  const r = await graph(cfg, `${encodeURIComponent(cfg.waba_id)}/message_templates`, {
    method: "POST",
    body: JSON.stringify({ name: nome, language: cfg.idioma || "pt_BR", category: "MARKETING", components: [body] }),
  });
  return { nome, status: statusMeta(String(r?.status ?? "PENDING")) };
}

function statusMeta(s: string): ConfigAniversario["modelo_status"] {
  const v = s.toUpperCase();
  if (v === "APPROVED") return "aprovado";
  if (v === "REJECTED" || v === "DISABLED" || v === "PAUSED") return "rejeitado";
  return "em_analise";
}

/** Consulta na Meta se o modelo já foi aprovado. */
export async function consultarModelo(cfg: ConfigAniversario) {
  if (!cfg.waba_id || !cfg.modelo_nome) throw new Error("Nenhuma mensagem enviada para aprovação ainda.");
  const r = await graph(cfg, `${encodeURIComponent(cfg.waba_id)}/message_templates?name=${encodeURIComponent(cfg.modelo_nome)}&fields=name,status,rejected_reason`);
  const m = ((r?.data as { name: string; status: string; rejected_reason?: string }[] | undefined) ?? []).find((x) => x.name === cfg.modelo_nome);
  if (!m) throw new Error("A Meta não encontrou o modelo. Envie a mensagem para aprovação de novo.");
  const status = statusMeta(m.status);
  const motivo = status === "rejeitado" && m.rejected_reason && m.rejected_reason !== "NONE" ? m.rejected_reason : null;
  return { status, motivo };
}

/** Envia a mensagem de aniversário (modelo aprovado) para um celular. */
export async function enviarAniversario(cfg: ConfigAniversario, telefone: string, nome: string) {
  if (!cfg.phone_number_id) throw new Error("Informe o ID do número de telefone do WhatsApp.");
  if (!cfg.modelo_nome || cfg.modelo_status !== "aprovado") throw new Error("A mensagem ainda não foi aprovada pela Meta.");
  const para = telefoneInternacional(telefone);
  if (!para) throw new Error("Celular inválido.");
  const primeiroNome = nome.trim().split(/\s+/)[0] ?? nome;
  const template: Record<string, unknown> = { name: cfg.modelo_nome, language: { code: cfg.idioma || "pt_BR" } };
  if (usaNome(cfg.texto)) template.components = [{ type: "body", parameters: [{ type: "text", text: primeiroNome }] }];
  await graph(cfg, `${encodeURIComponent(cfg.phone_number_id)}/messages`, {
    method: "POST",
    body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: para, type: "template", template }),
  });
}

/** Chave que o agendador da Cloudflare envia para disparar a rotina diária. */
export async function chaveAgendador(segredo: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${segredo}:mcad-agendador`));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}
