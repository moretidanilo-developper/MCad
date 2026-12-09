/** Sem Supabase configurado, o app roda com dados fictícios em memória. */
export const MODO_DEMO = !process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_MODO_DEMO === "1";
export const COOKIE_DEMO = "demo_perfil";

/** Schema do Mcad no Postgres (separado das tabelas de outros sistemas). */
export const SCHEMA = "mcad";
export const BUCKET_FOTOS = "mcad-fotos";
