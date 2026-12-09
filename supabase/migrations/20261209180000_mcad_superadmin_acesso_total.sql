-- =============================================================
-- Superadmin com acesso livre a todos os clientes (Danilo, 2026-12-09)
-- O superadmin (com 2FA) passa a ter, em qualquer cliente, as mesmas
-- permissões de um administrador do cliente. Tudo o que ele altera fica
-- na auditoria do cliente com o próprio usuário.
-- =============================================================

create or replace function mcad.membro_de(p_entidade uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from mcad.membros_equipe m join mcad.entidades e on e.id = m.entidade_id
                 where m.entidade_id = p_entidade and m.user_id = auth.uid() and m.ativo and e.ativo)
      or mcad.sou_superadmin()  -- já exige 2FA
$$;

create or replace function mcad.tem_permissao(p_entidade uuid, p_permissao text)
returns boolean language sql stable security definer set search_path = '' as $$
  select mcad.mfa_ok() and (
    exists (
      select 1 from mcad.membros_equipe m
      join mcad.perfis_acesso p on p.id = m.perfil_id
      join mcad.entidades e on e.id = m.entidade_id
      where m.entidade_id = p_entidade and m.user_id = auth.uid() and m.ativo and e.ativo
        and (p.administrador or p_permissao = any(p.permissoes))
    )
    or exists (select 1 from mcad.superadmins s where s.user_id = auth.uid() and s.ativo)
  )
$$;

create or replace function mcad.sou_administrador(p_entidade uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from mcad.membros_equipe m join mcad.perfis_acesso p on p.id = m.perfil_id
    where m.entidade_id = p_entidade and m.user_id = auth.uid() and m.ativo and p.administrador
  ) or mcad.sou_superadmin()
$$;
