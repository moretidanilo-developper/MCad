import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { caminho } from "@/lib/caminho";
import { createClient } from "@/lib/supabase/server";

/** Destino dos links de e-mail (convite da equipe, recuperação de senha). */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const ir = (p: string) => NextResponse.redirect(new URL(caminho(p), request.url));
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  // Link do envio padrão do Supabase (recuperação de senha)
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    return ir(error ? "/entrar?erro=link" : "/entrar/definir-senha");
  }

  if (token_hash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ token_hash, type });
    if (!error) {
      const destino = type === "invite" || type === "recovery" ? "/entrar/definir-senha" : "/painel";
      return ir(destino);
    }
  }
  return ir("/entrar?erro=convite");
}
