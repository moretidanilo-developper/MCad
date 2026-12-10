import "server-only";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Associado, Entidade } from "@/lib/tipos";
import type { Permissao } from "@/lib/permissoes";

/** Cliente que o superadmin abriu pela Plataforma (id da entidade). */
export const COOKIE_CLIENTE_PLATAFORMA = "mcad_cliente_plataforma";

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
  if (precisaTrocarSenha(claims)) redirect("/entrar/definir-senha");

  // Superadmin dentro do painel de um cliente (aberto pela Plataforma): acesso de administrador
  const clienteAberto = (await cookies()).get(COOKIE_CLIENTE_PLATAFORMA)?.value;
  if (clienteAberto) {
    const { data: sa } = await supabase.from("superadmins").select("nome, ativo").eq("user_id", claims.sub).maybeSingle();
    if (sa?.ativo) {
      if (claims.aal !== "aal2") redirect("/entrar/2fa");
      const { data: ent } = await supabase.from("entidades").select("*").eq("id", clienteAberto).maybeSingle();
      if (!ent) redirect("/plataforma");
      const perfil: Perfil = { id: "", nome: "Administração da plataforma", administrador: true, permissoes: [] };
      return {
        supabase,
        userId: claims.sub as string,
        membro: { id: "", nome: sa.nome as string, entidade_id: ent.id as string },
        perfil,
        pode: ((): boolean => true) as (p: Permissao) => boolean,
        entidade: ent as Entidade,
        plataforma: true,
      };
    }
  }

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
    plataforma: false,
  };
});

/** Exige superadministrador da plataforma (com 2FA). */
export const exigirSuperadmin = cache(async () => {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims) redirect("/entrar");
  if (precisaTrocarSenha(claims)) redirect("/entrar/definir-senha");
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

  // Conta própria do portal (entrada por CPF + data de nascimento)
  if (!associado) {
    ({ data: associado } = await supabase.from("associados").select("*").eq("portal_user_id", claimsData.claims.sub).maybeSingle());
  }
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

/** Conta criada com senha provisória que ainda não foi trocada. */
export function precisaTrocarSenha(claims: { app_metadata?: unknown } | null | undefined) {
  return (claims?.app_metadata as { mcad_trocar_senha?: boolean } | undefined)?.mcad_trocar_senha === true;
}
