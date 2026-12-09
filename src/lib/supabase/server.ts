import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

// Schema "mcad" sem tipos gerados ainda.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Cliente = SupabaseClient<any, any, any>;
import { cookies } from "next/headers";
import { connection } from "next/server";
import { MODO_DEMO, SCHEMA } from "@/lib/demo/modo";
import { criarClienteDemo } from "@/lib/demo/cliente";

export async function createClient(): Promise<Cliente> {
  const cookieStore = await cookies();

  if (MODO_DEMO) {
    // O banco de demonstração é síncrono em memória: avisa o Next que há IO por pedido.
    await connection();
    return criarClienteDemo({
      get: (n) => cookieStore.get(n)?.value,
      set: (n, v) => {
        try {
          if (v === null) cookieStore.delete(n);
          else cookieStore.set(n, v, { httpOnly: true, sameSite: "lax", path: "/" });
        } catch {
          /* Server Component: só leitura */
        }
      },
    }) as unknown as SupabaseClient;
  }

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      db: { schema: SCHEMA },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Chamado de um Server Component: o proxy renova a sessão.
          }
        },
      },
    },
  );
}
