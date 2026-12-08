import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Cliente com a chave secreta: ignora RLS. Use apenas no servidor e somente
 * para operações que não podem ser feitas com a sessão do usuário
 * (achar o e-mail de um CPF no login, convidar membros, foto na validação pública).
 */
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
