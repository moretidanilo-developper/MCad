import { NextResponse, type NextRequest } from "next/server";
import { caminho } from "@/lib/caminho";
import { createClient } from "@/lib/supabase/server";
import { COOKIE_CLIENTE_PLATAFORMA } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const destino = request.nextUrl.searchParams.get("para") === "portal" ? "/portal/entrar" : "/entrar";
  const r = NextResponse.redirect(new URL(caminho(destino), request.url), { status: 303 });
  r.cookies.delete(COOKIE_CLIENTE_PLATAFORMA);
  return r;
}
