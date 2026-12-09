-- =============================================================
-- Plataforma (SaaS): superadministradores e contas de clientes
-- Cada cliente é uma entidade (sindicato/empresa) identificada pelo CNPJ.
-- O superadministrador cria e suspende clientes e cadastra o 1º administrador
-- de cada um, mas NÃO enxerga dados de associados (LGPD): só totais.
-- =============================================================

create table mcad.superadmins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  email text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
alter table mcad.superadmins enable row level security;

-- Dados de conta do cliente
alter table mcad.entidades
  add column ativo boolean not null default true,
  add column responsavel text,
  add column email_contato text,
  add column telefone_contato text,
  add column observacoes text,
  add column criado_por uuid references auth.users(id),
  add constraint entidades_cnpj_formato check (cnpj is null or cnpj ~ '^[0-9]{14}$');

-- Superadministrador ativo, com 2FA
create or replace function mcad.sou_superadmin() returns boolean
language sql stable security definer set search_path = '' as $$
  select mcad.mfa_ok() and exists (
    select 1 from mcad.superadmins s where s.user_id = auth.uid() and s.ativo)
$$;

-- Cliente suspenso: a equipe perde o acesso (as funções abaixo passam a checar entidade ativa)
create or replace function mcad.membro_de(p_entidade uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from mcad.membros_equipe m join mcad.entidades e on e.id = m.entidade_id
                 where m.entidade_id = p_entidade and m.user_id = auth.uid() and m.ativo and e.ativo)
$$;

create or replace function mcad.tem_permissao(p_entidade uuid, p_permissao text)
returns boolean language sql stable security definer set search_path = '' as $$
  select mcad.mfa_ok() and exists (
    select 1 from mcad.membros_equipe m
    join mcad.perfis_acesso p on p.id = m.perfil_id
    join mcad.entidades e on e.id = m.entidade_id
    where m.entidade_id = p_entidade and m.user_id = auth.uid() and m.ativo and e.ativo
      and (p.administrador or p_permissao = any(p.permissoes))
  )
$$;

-- Carteirinha de cliente suspenso aparece como inativa
create or replace function mcad.validar_carteirinha(p_token uuid)
returns table (nome text, foto_path text, situacao text, valida_ate date, entidade text, numero integer)
language sql stable security definer set search_path = '' as $$
  select a.nome, a.foto_path,
         case when e.ativo and a.status = 'ativo' and (a.carteirinha_validade is null or a.carteirinha_validade >= current_date)
              then 'ATIVO' else 'INATIVO' end,
         a.carteirinha_validade, coalesce(e.sigla, e.nome), a.numero
  from mcad.associados a join mcad.entidades e on e.id = a.entidade_id
  where a.carteirinha_token = p_token and a.anonimizado_em is null
$$;

-- Políticas do superadministrador
create policy "superadmin vê a si mesmo" on mcad.superadmins for select to authenticated
  using (user_id = (select auth.uid()) or mcad.sou_superadmin());

create policy "superadmin vê clientes" on mcad.entidades for select to authenticated
  using (mcad.sou_superadmin());
create policy "superadmin cria clientes" on mcad.entidades for insert to authenticated
  with check (mcad.sou_superadmin());
create policy "superadmin edita clientes" on mcad.entidades for update to authenticated
  using (mcad.sou_superadmin()) with check (mcad.sou_superadmin());

create policy "superadmin vê perfis" on mcad.perfis_acesso for select to authenticated
  using (mcad.sou_superadmin());
create policy "superadmin vê usuários dos clientes" on mcad.membros_equipe for select to authenticated
  using (mcad.sou_superadmin());

-- Só o superadmin altera dados de conta (ativo, CNPJ, responsável); o cliente edita as regras dele
create or replace function mcad.tg_proteger_conta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or mcad.sou_superadmin() then return new; end if;
  if new.ativo is distinct from old.ativo or new.cnpj is distinct from old.cnpj
     or new.responsavel is distinct from old.responsavel or new.email_contato is distinct from old.email_contato
     or new.telefone_contato is distinct from old.telefone_contato or new.observacoes is distinct from old.observacoes
     or new.criado_por is distinct from old.criado_por then
    raise exception 'Só a administração da plataforma altera os dados da conta';
  end if;
  return new;
end $$;
create trigger entidades_proteger_conta before update on mcad.entidades
for each row execute function mcad.tg_proteger_conta();

-- O 1º administrador de um cliente é criado pelo superadmin (o trigger de proteção aceita)
create or replace function mcad.tg_proteger_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_admin boolean;
begin
  if auth.uid() is null or mcad.sou_superadmin() then return new; end if;
  if tg_table_name = 'perfis_acesso' then
    v_admin := new.administrador or (tg_op = 'UPDATE' and old.administrador);
  else
    select p.administrador into v_admin from mcad.perfis_acesso p where p.id = new.perfil_id;
    if tg_op = 'UPDATE' and not v_admin then
      select p.administrador into v_admin from mcad.perfis_acesso p where p.id = old.perfil_id;
    end if;
  end if;
  if v_admin and not mcad.sou_administrador(new.entidade_id) then
    raise exception 'Só um administrador pode conceder ou alterar acesso de administrador';
  end if;
  return new;
end $$;

-- Lista de clientes com totais (sem dados pessoais de associados)
create or replace function mcad.plataforma_clientes()
returns table (id uuid, nome text, sigla text, cnpj text, ativo boolean, responsavel text, email_contato text,
               telefone_contato text, criado_em timestamptz, associados bigint, associados_ativos bigint,
               usuarios bigint, administradores text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not mcad.sou_superadmin() then raise exception 'Sem permissão'; end if;
  return query
  select e.id, e.nome, e.sigla, e.cnpj, e.ativo, e.responsavel, e.email_contato, e.telefone_contato, e.criado_em,
    (select count(*) from mcad.associados a where a.entidade_id = e.id),
    (select count(*) from mcad.associados a where a.entidade_id = e.id and a.status = 'ativo'),
    (select count(*) from mcad.membros_equipe m where m.entidade_id = e.id and m.ativo),
    (select string_agg(m.nome || coalesce(' <' || m.email || '>', ''), ', ' order by m.nome)
       from mcad.membros_equipe m join mcad.perfis_acesso p on p.id = m.perfil_id
      where m.entidade_id = e.id and m.ativo and p.administrador)
  from mcad.entidades e
  order by e.nome;
end $$;

-- Auditoria das contas de clientes
create trigger auditoria_entidades after insert or update on mcad.entidades
for each row execute function mcad.tg_auditoria();

grant select, insert, update, delete on mcad.superadmins to authenticated;
grant all on mcad.superadmins to service_role;
revoke execute on function mcad.sou_superadmin(), mcad.plataforma_clientes(), mcad.tg_proteger_conta() from public, anon;
grant execute on function mcad.sou_superadmin(), mcad.plataforma_clientes() to authenticated, service_role;
grant execute on function mcad.validar_carteirinha(uuid) to anon, authenticated;
