import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Associado, Entidade, Papel } from "@/lib/tipos";

/** Exige usuário da equipe com 2FA verificado. Retorna cliente, membro e entidade. */
export async function exigirEquipe(papeis?: Papel[]) {
  const ctx = await carregarEquipe();
  if (papeis && !papeis.includes(ctx.membro.papel)) redirect("/painel?erro=permissao");
  return ctx;
}

const carregarEquipe = cache(async () => {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims) redirect("/entrar");

  const { data: membro } = await supabase
    .from("membros_equipe")
    .select("id, nome, papel, entidade_id")
    .eq("user_id", claims.sub)
    .eq("ativo", true)
    .maybeSingle();
  if (!membro) redirect("/entrar?erro=sem-acesso");

  if (claims.aal !== "aal2") redirect("/entrar/2fa");

  const { data: entidade } = await supabase
    .from("entidades")
    .select("*")
    .eq("id", membro.entidade_id)
    .single();

  return {
    supabase,
    userId: claims.sub as string,
    membro: membro as { id: string; nome: string; papel: Papel; entidade_id: string },
    entidade: entidade as Entidade,
  };
});

/** Exige associado logado e vinculado a um cadastro. */
export const exigirAssociado = cache(async () => {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  if (!claimsData?.claims) redirect("/portal/entrar");

  let { data: associado } = await supabase
    .from("associados")
    .select("*")
    .eq("user_id", claimsData.claims.sub)
    .maybeSingle();

  if (!associado) {
    const { data: id } = await supabase.rpc("vincular_meu_cadastro");
    if (!id) redirect("/portal/entrar?erro=sem-cadastro");
    ({ data: associado } = await supabase.from("associados").select("*").eq("id", id).single());
  }

  const { data: entidade } = await supabase
    .from("entidades")
    .select("*")
    .eq("id", associado!.entidade_id)
    .single();

  return { supabase, associado: associado as Associado, entidade: entidade as Entidade };
});

export const pode = {
  editarCadastro: (p: Papel) => p === "admin" || p === "secretaria",
  verFinanceiro: (p: Papel) => p === "admin" || p === "diretoria" || p === "financeiro",
  gerirFinanceiro: (p: Papel) => p === "admin" || p === "financeiro",
  alterarStatus: (p: Papel) => p !== undefined,
  desfiliar: (p: Papel) => p === "admin" || p === "diretoria",
  exportar: (p: Papel) => p === "admin" || p === "diretoria" || p === "secretaria",
  admin: (p: Papel) => p === "admin",
};
