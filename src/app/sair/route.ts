import { NextResponse, type NextRequest } from "next/server";
import { caminho } from "@/lib/caminho";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const destino = request.nextUrl.searchParams.get("para") === "portal" ? "/portal/entrar" : "/entrar";
  return NextResponse.redirect(new URL(caminho(destino), request.url), { status: 303 });
}
