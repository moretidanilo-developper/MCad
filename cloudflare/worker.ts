// Ponto de entrada do Worker: o app Next.js (OpenNext) + o agendador diário.
// @ts-ignore: gerado pelo build (npx opennextjs-cloudflare build)
import { default as app } from "../.open-next/worker.js";

type Env = { SUPABASE_SECRET_KEY?: string; NEXT_PUBLIC_SITE_URL?: string; NEXT_PUBLIC_BASE_PATH?: string };
type Ctx = { waitUntil(p: Promise<unknown>): void };

async function chaveAgendador(segredo: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${segredo}:mcad-agendador`));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

export default {
  fetch: app.fetch,
  // Cron "0 12 * * *" (9h em Brasília): mensagens de aniversário
  async scheduled(_evento: unknown, env: Env, ctx: Ctx) {
    if (!env.SUPABASE_SECRET_KEY) return;
    const base = `${env.NEXT_PUBLIC_SITE_URL ?? "https://mdeploy.com.br"}${env.NEXT_PUBLIC_BASE_PATH ?? "/mcad"}`;
    const req = new Request(`${base}/api/agendador/aniversarios`, {
      method: "POST",
      headers: { "x-mcad-agendador": await chaveAgendador(env.SUPABASE_SECRET_KEY) },
    });
    ctx.waitUntil(app.fetch(req, env, ctx));
  },
};

// @ts-ignore: gerado pelo build
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "../.open-next/worker.js";
