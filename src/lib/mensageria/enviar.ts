import "server-only";
import { provedor, telefoneInternacional, type Canal } from "./provedores";

export interface ConfigMensageria {
  canal: Canal | "desligado";
  provedor: string;
  parametros: Record<string, string>;
  token: string | null;
}

const TEMPO_LIMITE_MS = 15_000;

async function chamar(url: string, init: RequestInit): Promise<{ status: number; corpo: unknown; texto: string }> {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(TEMPO_LIMITE_MS) });
  const texto = await r.text();
  let corpo: unknown = null;
  try { corpo = JSON.parse(texto); } catch { /* resposta sem JSON */ }
  return { status: r.status, corpo, texto };
}

/** Meta Cloud API: modelo de autenticação com botão "Copiar código" (o código vai no corpo e no botão). */
async function whatsappMeta(cfg: ConfigMensageria, para: string, codigo: string) {
  const p = cfg.parametros;
  const r = await chamar(`https://graph.facebook.com/v23.0/${encodeURIComponent(p.phone_number_id)}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: para,
      type: "template",
      template: {
        name: p.modelo || "codigo_verificacao",
        language: { code: p.idioma || "pt_BR" },
        components: [
          { type: "body", parameters: [{ type: "text", text: codigo }] },
          { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: codigo }] },
        ],
      },
    }),
  });
  if (r.status >= 300) {
    const erro = (r.corpo as { error?: { message?: string } } | null)?.error?.message;
    throw new Error(erro ?? `WhatsApp respondeu ${r.status}`);
  }
}

async function smsMobizon(cfg: ConfigMensageria, para: string, texto: string) {
  const form = new URLSearchParams({ recipient: para, text: texto });
  if (cfg.parametros.remetente) form.set("from", cfg.parametros.remetente);
  const url = `https://api.mobizon.com.br/service/message/sendsmsmessage?output=json&api=v1&apiKey=${encodeURIComponent(cfg.token ?? "")}`;
  const r = await chamar(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form });
  const c = r.corpo as { code?: number; message?: string } | null;
  if (r.status >= 300 || !c || c.code !== 0) throw new Error(c?.message || `Mobizon respondeu ${r.status}`);
}

async function smsComtele(cfg: ConfigMensageria, para: string, texto: string) {
  const r = await chamar("https://sms.comtele.com.br/api/v2/send", {
    method: "POST",
    headers: { "auth-key": cfg.token ?? "", "Content-Type": "application/json" },
    body: JSON.stringify({ Sender: cfg.parametros.remetente || "Mcad", Receivers: para, Content: texto }),
  });
  const c = r.corpo as { Success?: boolean; Message?: string } | null;
  if (r.status >= 300 || !c?.Success) throw new Error(c?.Message || `Comtele respondeu ${r.status}`);
}

/** Envia o código de confirmação pelo canal configurado pelo cliente. Lança erro com a mensagem do provedor. */
export async function enviarCodigoTelefone(cfg: ConfigMensageria, telefone: string, codigo: string, sigla: string) {
  const p = provedor(cfg.provedor);
  if (!p || cfg.canal === "desligado" || p.canal !== cfg.canal) throw new Error("Confirmação por celular não está configurada.");
  if (!cfg.token) throw new Error("Falta o token do provedor.");
  const para = telefoneInternacional(telefone);
  if (!para) throw new Error("Celular inválido.");
  // Curto e sem acentos: cabe em um SMS só
  const texto = `${sigla}: seu codigo de confirmacao e ${codigo}. Vale por 10 minutos. Nao compartilhe.`;
  switch (p.id) {
    case "whatsapp_meta": return whatsappMeta(cfg, para, codigo);
    case "sms_mobizon": return smsMobizon(cfg, para, texto);
    case "sms_comtele": return smsComtele(cfg, para, texto);
  }
  throw new Error("Provedor sem implementação.");
}
