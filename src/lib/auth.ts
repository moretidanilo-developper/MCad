import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Associado, Entidade } from "@/lib/tipos";
import type { Permissao } from "@/lib/permissoes";

export interface Perfil {
  id: string;
  nome: string;
  administrador: boolean;
  permissoes: Permissao[];
}

/**
 * Exige usuário da equipe com 2FA verificado. Com `permissao`, exige também
 * essa permissão (ou qualquer uma da lista). Retorna cliente, membro, entidade e `pode()`.
 */
export async function exigirEquipe(permissao?: Permissao | Permissao[]) {
  const ctx = await carregarEquipe();
  const lista = permissao === undefined ? [] : Array.isArray(permissao) ? permissao : [permissao];
  if (lista.length && !lista.some(ctx.pode)) redirect("/painel?erro=permissao");
  return ctx;
}

const carregarEquipe = cache(async () => {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims) redirect("/entrar");

  const { data: membro } = await supabase
    .from("membros_equipe")
    .select("id, nome, entidade_id, perfis_acesso(id, nome, administrador, permissoes)")
    .eq("user_id", claims.sub)
    .eq("ativo", true)
    .maybeSingle();
  if (!membro) {
    // Administração da plataforma não pertence a nenhum cliente
    const { data: sa } = await supabase.from("superadmins").select("ativo").eq("user_id", claims.sub).maybeSingle();
    redirect(sa?.ativo ? "/plataforma" : "/entrar?erro=sem-acesso");
  }

  if (claims.aal !== "aal2") redirect("/entrar/2fa");

  const { data: entidade } = await supabase
    .from("entidades")
    .select("*")
    .eq("id", membro.entidade_id)
    .single();
  // Conta do cliente suspensa pela administração da plataforma
  if (!entidade || entidade.ativo === false) redirect("/entrar?erro=suspenso");

  const perfil = membro.perfis_acesso as unknown as Perfil;
  const pode = (p: Permissao) => perfil.administrador || perfil.permissoes.includes(p);

  return {
    supabase,
    userId: claims.sub as string,
    membro: { id: membro.id as string, nome: membro.nome as string, entidade_id: membro.entidade_id as string },
    perfil,
    pode,
    entidade: entidade as Entidade,
  };
});

/** Exige superadministrador da plataforma (com 2FA). */
export const exigirSuperadmin = cache(async () => {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims) redirect("/entrar");
  const { data: sa } = await supabase.from("superadmins").select("nome, ativo").eq("user_id", claims.sub).maybeSingle();
  if (!sa?.ativo) redirect("/entrar?erro=sem-acesso");
  if (claims.aal !== "aal2") redirect("/entrar/2fa");
  return { supabase, userId: claims.sub as string, nome: sa.nome as string };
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
