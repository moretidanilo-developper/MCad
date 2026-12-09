"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_DEMO, MODO_DEMO } from "@/lib/demo/modo";

export async function entrarDemo(form: FormData) {
  if (!MODO_DEMO) return;
  const perfil = String(form.get("perfil"));
  if (!["admin", "diretoria", "secretaria", "financeiro", "atendimento", "associado", "plataforma"].includes(perfil)) return;
  (await cookies()).set(COOKIE_DEMO, perfil, { httpOnly: true, sameSite: "lax", path: "/" });
  redirect(perfil === "associado" ? "/portal" : perfil === "plataforma" ? "/plataforma" : "/painel");
}
