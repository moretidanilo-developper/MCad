import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_DEMO, MODO_DEMO } from "@/lib/demo/modo";

function irPara(request: NextRequest, pathname: string) {
  const url = request.nextUrl.clone(); // mantém o basePath (/mcad)
  url.pathname = pathname;
  url.search = "";
  return NextResponse.redirect(url);
}

function protegerRotas(request: NextRequest, logado: boolean) {
  const path = request.nextUrl.pathname;
  // Checagem otimista; a autorização real está no banco (RLS) e nas páginas.
  if (!logado && path.startsWith("/painel")) return irPara(request, "/entrar");
  if (!logado && path.startsWith("/portal") && !path.startsWith("/portal/entrar"))
    return irPara(request, "/portal/entrar");
  return null;
}

export async function updateSession(request: NextRequest) {
  if (MODO_DEMO) return protegerRotas(request, request.cookies.has(COOKIE_DEMO)) ?? NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Renova o token se necessário. Não coloque código entre a criação do
  // cliente e esta chamada.
  const { data } = await supabase.auth.getClaims();
  return protegerRotas(request, !!data?.claims) ?? response;
}
