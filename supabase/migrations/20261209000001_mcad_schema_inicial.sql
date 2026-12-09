-- =============================================================
-- MVP Gestão de Associados — schema inicial (multi-entidade)
-- =============================================================

create extension if not exists pgcrypto with schema extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- Schema próprio: não mistura com as tabelas de outros sistemas do mesmo projeto.
create schema if not exists mcad;
grant usage on schema mcad to anon, authenticated, service_role;

-- ---------- Tipos ----------
create type mcad.status_filiacao as enum ('ativo', 'inadimplente', 'desfiliado', 'aposentado');
create type mcad.status_mensalidade as enum ('aberta', 'paga', 'cancelada');
create type mcad.status_solicitacao as enum ('pendente', 'aprovada', 'rejeitada');

-- ---------- Entidades (sindicatos) ----------
create table mcad.entidades (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  sigla text,
  cnpj text unique,
  logo_path text,
  valor_mensalidade_padrao numeric(10,2) not null default 0,
  dia_vencimento smallint not null default 10 check (dia_vencimento between 1 and 28),
  meses_para_inadimplencia smallint not null default 3 check (meses_para_inadimplencia >= 1),
  validade_carteirinha_meses smallint not null default 12,
  criado_em timestamptz not null default now()
);

-- ---------- Perfis de acesso (permissões configuráveis) ----------
-- permissoes: lista de chaves "modulo.acao" (ver src/lib/permissoes.ts).
-- administrador = true libera tudo e não pode ficar sem ninguém ativo.
create table mcad.perfis_acesso (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references mcad.entidades(id) on delete cascade,
  nome text not null,
  descricao text,
  administrador boolean not null default false,
  permissoes text[] not null default '{}',
  criado_em timestamptz not null default now(),
  unique (entidade_id, nome)
);

-- ---------- Equipe interna (usuários) ----------
create table mcad.membros_equipe (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references mcad.entidades(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  nome text not null,
  perfil_id uuid not null references mcad.perfis_acesso(id) on delete restrict,
  email text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (entidade_id, user_id)
);
create index on mcad.membros_equipe (user_id);

-- ---------- Empresas (empregadores) ----------
create table mcad.empresas (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references mcad.entidades(id) on delete cascade,
  nome text not null,
  cnpj text,
  criado_em timestamptz not null default now(),
  unique (entidade_id, cnpj)
);
create index on mcad.empresas (entidade_id);

-- ---------- Associados ----------
create table mcad.associados (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references mcad.entidades(id) on delete restrict,
  user_id uuid unique references auth.users(id) on delete set null,
  numero integer not null,
  -- dados pessoais
  nome text not null,
  cpf char(11) not null check (cpf ~ '^[0-9]{11}$'),
  rg text,
  data_nascimento date,
  email text,
  telefone text,
  -- endereço
  cep char(8) check (cep is null or cep ~ '^[0-9]{8}$'),
  logradouro text,
  numero_endereco text,
  complemento text,
  bairro text,
  cidade text,
  uf char(2),
  -- dados profissionais
  empresa_id uuid references mcad.empresas(id) on delete set null,
  cargo text,
  matricula text,
  data_admissao date,
  base_territorial text,
  -- filiação
  status mcad.status_filiacao not null default 'ativo',
  data_filiacao date not null default current_date,
  valor_mensalidade numeric(10,2),           -- null = usa o padrão da entidade
  isento boolean not null default false,
  -- carteirinha
  foto_path text,
  carteirinha_token uuid not null unique default gen_random_uuid(),
  carteirinha_validade date,
  -- LGPD
  anonimizado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (entidade_id, cpf),
  unique (entidade_id, numero)
);
create index on mcad.associados (entidade_id, status);
create index on mcad.associados (empresa_id);
create index associados_nome_trgm on mcad.associados using gin (nome extensions.gin_trgm_ops);
create index on mcad.associados (lower(email));

-- ---------- Histórico de status ----------
create table mcad.historico_status (
  id bigserial primary key,
  associado_id uuid not null references mcad.associados(id) on delete cascade,
  status_anterior mcad.status_filiacao,
  status_novo mcad.status_filiacao not null,
  motivo text,
  alterado_por uuid references auth.users(id),
  alterado_em timestamptz not null default now()
);
create index on mcad.historico_status (associado_id, alterado_em desc);

-- ---------- Solicitações de alteração (portal) ----------
create table mcad.solicitacoes_alteracao (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references mcad.entidades(id) on delete cascade,
  associado_id uuid not null references mcad.associados(id) on delete cascade,
  campos jsonb not null,
  status mcad.status_solicitacao not null default 'pendente',
  observacao text,
  criado_em timestamptz not null default now(),
  revisado_por uuid references auth.users(id),
  revisado_em timestamptz
);
create index on mcad.solicitacoes_alteracao (entidade_id, status);

-- ---------- Mensalidades ----------
create table mcad.mensalidades (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references mcad.entidades(id) on delete cascade,
  associado_id uuid not null references mcad.associados(id) on delete cascade,
  competencia date not null check (extract(day from competencia) = 1),
  valor numeric(10,2) not null check (valor >= 0),
  vencimento date not null,
  status mcad.status_mensalidade not null default 'aberta',
  pago_em date,
  valor_pago numeric(10,2),
  forma_pagamento text,
  baixado_por uuid references auth.users(id),
  observacao text,
  criado_em timestamptz not null default now(),
  unique (associado_id, competencia)
);
create index on mcad.mensalidades (entidade_id, competencia);
create index on mcad.mensalidades (entidade_id, status, vencimento);

-- ---------- LGPD: termos e consentimentos ----------
create table mcad.termos_privacidade (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references mcad.entidades(id) on delete cascade,
  versao integer not null,
  texto text not null,
  publicado_em timestamptz not null default now(),
  unique (entidade_id, versao)
);

create table mcad.consentimentos (
  id bigserial primary key,
  associado_id uuid not null references mcad.associados(id) on delete cascade,
  termo_id uuid not null references mcad.termos_privacidade(id),
  aceito_em timestamptz not null default now(),
  canal text not null default 'portal',
  ip text,
  unique (associado_id, termo_id)
);

create table mcad.solicitacoes_titular (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references mcad.entidades(id) on delete cascade,
  associado_id uuid not null references mcad.associados(id) on delete cascade,
  tipo text not null check (tipo in ('copia', 'exclusao', 'anonimizacao', 'outro')),
  descricao text,
  status mcad.status_solicitacao not null default 'pendente',
  criado_em timestamptz not null default now(),
  respondido_em timestamptz,
  respondido_por uuid references auth.users(id)
);

-- ---------- Auditoria ----------
create table mcad.auditoria (
  id bigserial primary key,
  entidade_id uuid references mcad.entidades(id) on delete set null,
  user_id uuid,
  acao text not null,          -- insert | update | delete | visualizacao | exportacao
  tabela text,
  registro_id uuid,
  detalhes jsonb,
  ip text,
  criado_em timestamptz not null default now()
);
create index on mcad.auditoria (entidade_id, criado_em desc);
create index on mcad.auditoria (registro_id);

-- =============================================================
-- Funções auxiliares de autorização
-- =============================================================

-- Usuário interno com 2FA verificado? (aal2)
create or replace function mcad.mfa_ok() returns boolean
language sql stable set search_path = '' as $$
  select coalesce((auth.jwt() ->> 'aal') = 'aal2', false)
$$;

-- Usuário ativo da equipe desta entidade (sem exigir 2FA: usado para ler o próprio vínculo)
create or replace function mcad.membro_de(p_entidade uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from mcad.membros_equipe m
                 where m.entidade_id = p_entidade and m.user_id = auth.uid() and m.ativo)
$$;

-- Usuário da equipe com 2FA ativo
create or replace function mcad.eh_equipe(p_entidade uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select mcad.mfa_ok() and mcad.membro_de(p_entidade)
$$;

-- Usuário da equipe (com 2FA) cujo perfil tem a permissão, ou é administrador
create or replace function mcad.tem_permissao(p_entidade uuid, p_permissao text)
returns boolean language sql stable security definer set search_path = '' as $$
  select mcad.mfa_ok() and exists (
    select 1 from mcad.membros_equipe m join mcad.perfis_acesso p on p.id = m.perfil_id
    where m.entidade_id = p_entidade and m.user_id = auth.uid() and m.ativo
      and (p.administrador or p_permissao = any(p.permissoes))
  )
$$;

create or replace function mcad.meu_associado_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select a.id from mcad.associados a where a.user_id = auth.uid()
$$;

-- =============================================================
-- Triggers
-- =============================================================

create or replace function mcad.tg_atualizado_em() returns trigger
language plpgsql set search_path = '' as $$
begin new.atualizado_em := now(); return new; end $$;

create trigger associados_atualizado_em before update on mcad.associados
for each row execute function mcad.tg_atualizado_em();

-- Número sequencial do associado por entidade
create or replace function mcad.tg_numero_associado() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.numero is null then
    perform pg_advisory_xact_lock(hashtext(new.entidade_id::text));
    select coalesce(max(numero), 0) + 1 into new.numero
    from mcad.associados where entidade_id = new.entidade_id;
  end if;
  return new;
end $$;

create trigger associados_numero before insert on mcad.associados
for each row execute function mcad.tg_numero_associado();

-- Histórico de status (motivo via set_config('app.motivo_status', ...))
create or replace function mcad.tg_historico_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into mcad.historico_status (associado_id, status_anterior, status_novo, motivo, alterado_por)
    values (
      new.id,
      case when tg_op = 'UPDATE' then old.status end,
      new.status,
      coalesce(nullif(current_setting('app.motivo_status', true), ''),
               case when tg_op = 'INSERT' then 'Cadastro inicial' end),
      auth.uid()
    );
  end if;
  return new;
end $$;

create trigger associados_historico after insert or update of status on mcad.associados
for each row execute function mcad.tg_historico_status();

-- Auditoria genérica de escrita
create or replace function mcad.tg_auditoria() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_row jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  v_det jsonb;
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(n.key, jsonb_build_object('de', o.value, 'para', n.value))
      into v_det
    from jsonb_each(to_jsonb(new)) n
    join jsonb_each(to_jsonb(old)) o using (key)
    where n.value is distinct from o.value and n.key not in ('atualizado_em');
    if v_det is null then return new; end if;
  end if;
  insert into mcad.auditoria (entidade_id, user_id, acao, tabela, registro_id, detalhes)
  values ((v_row ->> 'entidade_id')::uuid, auth.uid(), lower(tg_op), tg_table_name,
          (v_row ->> 'id')::uuid, v_det);
  return coalesce(new, old);
end $$;

create trigger auditoria_associados after insert or update or delete on mcad.associados
for each row execute function mcad.tg_auditoria();
create trigger auditoria_mensalidades after insert or update or delete on mcad.mensalidades
for each row execute function mcad.tg_auditoria();
create trigger auditoria_membros after insert or update or delete on mcad.membros_equipe
for each row execute function mcad.tg_auditoria();

-- =============================================================
-- Perfis de acesso: catálogo, perfis padrão e proteções
-- =============================================================

-- Mantenha igual a src/lib/permissoes.ts
create or replace function mcad.catalogo_permissoes() returns text[]
language sql immutable set search_path = '' as $$
  select array[
    'associados.ver','associados.criar','associados.editar','associados.importar','associados.exportar',
    'situacao.alterar','situacao.desfiliar','carteirinha.gerir',
    'solicitacoes.ver','solicitacoes.aprovar',
    'mensalidades.ver','mensalidades.gerar','mensalidades.baixar','mensalidades.exportar',
    'lgpd.tratar','equipe.gerir','configuracoes.editar','auditoria.ver'
  ]
$$;

alter table mcad.perfis_acesso add constraint permissoes_conhecidas
  check (permissoes <@ mcad.catalogo_permissoes());

create or replace function mcad.sou_administrador(p_entidade uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from mcad.membros_equipe m join mcad.perfis_acesso p on p.id = m.perfil_id
    where m.entidade_id = p_entidade and m.user_id = auth.uid() and m.ativo and p.administrador
  )
$$;

-- Só administradores criam/alteram perfis de administrador ou dão esse perfil a alguém
create or replace function mcad.tg_proteger_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_admin boolean;
begin
  if auth.uid() is null then return new; end if;  -- scripts/manutenção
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

create trigger perfis_proteger_admin before insert or update on mcad.perfis_acesso
for each row execute function mcad.tg_proteger_admin();
create trigger membros_proteger_admin before insert or update on mcad.membros_equipe
for each row execute function mcad.tg_proteger_admin();

-- Cada sindicato precisa manter pelo menos um administrador ativo
create or replace function mcad.tg_ultimo_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_ent uuid := coalesce(new.entidade_id, old.entidade_id);
begin
  if exists (select 1 from mcad.membros_equipe m where m.entidade_id = v_ent)
     and not exists (
       select 1 from mcad.membros_equipe m join mcad.perfis_acesso p on p.id = m.perfil_id
       where m.entidade_id = v_ent and m.ativo and p.administrador) then
    raise exception 'O sindicato precisa ter pelo menos um administrador ativo';
  end if;
  return null;
end $$;

create constraint trigger membros_ultimo_admin after update or delete on mcad.membros_equipe
deferrable initially deferred for each row execute function mcad.tg_ultimo_admin();
create constraint trigger perfis_ultimo_admin after update on mcad.perfis_acesso
deferrable initially deferred for each row execute function mcad.tg_ultimo_admin();

-- Perfis padrão para cada sindicato novo (editáveis depois)
create or replace function mcad.tg_perfis_padrao() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into mcad.perfis_acesso (entidade_id, nome, descricao, administrador, permissoes) values
    (new.id, 'Administrador', 'Acesso total, inclusive usuários e permissões', true, mcad.catalogo_permissoes()),
    (new.id, 'Diretoria', 'Consulta tudo, aprova desfiliações e exporta relatórios', false,
      array['associados.ver','associados.exportar','situacao.alterar','situacao.desfiliar','mensalidades.ver','mensalidades.exportar','solicitacoes.ver']),
    (new.id, 'Secretaria', 'Cadastra e mantém associados, valida atualizações do portal', false,
      array['associados.ver','associados.criar','associados.editar','associados.importar','associados.exportar','situacao.alterar','carteirinha.gerir','solicitacoes.ver','solicitacoes.aprovar']),
    (new.id, 'Financeiro', 'Gera cobranças, dá baixa em pagamentos e acompanha inadimplência', false,
      array['associados.ver','situacao.alterar','mensalidades.ver','mensalidades.gerar','mensalidades.baixar','mensalidades.exportar']);
  return new;
end $$;

create trigger entidades_perfis_padrao after insert on mcad.entidades
for each row execute function mcad.tg_perfis_padrao();

create trigger auditoria_perfis after insert or update or delete on mcad.perfis_acesso
for each row execute function mcad.tg_auditoria();

-- =============================================================
-- RPCs de negócio
-- =============================================================

-- Altera status com motivo (secretaria/admin; desfiliação exige diretoria/admin)
create or replace function mcad.alterar_status(p_associado uuid, p_status mcad.status_filiacao, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_ent uuid;
begin
  select entidade_id into v_ent from mcad.associados where id = p_associado;
  if v_ent is null then raise exception 'Associado não encontrado'; end if;
  if not mcad.tem_permissao(v_ent, 'situacao.alterar') then raise exception 'Sem permissão para alterar a situação'; end if;
  if p_status = 'desfiliado' and not mcad.tem_permissao(v_ent, 'situacao.desfiliar') then
    raise exception 'Seu perfil não tem permissão para desfiliar';
  end if;
  if coalesce(trim(p_motivo), '') = '' then raise exception 'Informe o motivo'; end if;
  perform set_config('app.motivo_status', p_motivo, true);
  update mcad.associados set status = p_status where id = p_associado;
end $$;

-- Foto e validade da carteirinha
create or replace function mcad.atualizar_carteirinha(p_associado uuid, p_foto_path text default null, p_renovar boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare v_a mcad.associados; v_meses smallint;
begin
  select * into v_a from mcad.associados where id = p_associado;
  if v_a.id is null then raise exception 'Associado não encontrado'; end if;
  if not mcad.tem_permissao(v_a.entidade_id, 'carteirinha.gerir') then raise exception 'Sem permissão'; end if;
  select validade_carteirinha_meses into v_meses from mcad.entidades where id = v_a.entidade_id;
  update mcad.associados set
    foto_path = coalesce(p_foto_path, foto_path),
    carteirinha_validade = case when p_renovar then (current_date + make_interval(months => v_meses))::date else carteirinha_validade end,
    carteirinha_token = case when p_renovar then gen_random_uuid() else carteirinha_token end
  where id = p_associado;
end $$;

-- Gera as mensalidades de uma competência para todos os ativos/inadimplentes não isentos
create or replace function mcad.gerar_mensalidades(p_entidade uuid, p_competencia date)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_ent mcad.entidades; v_comp date := date_trunc('month', p_competencia)::date; v_qtd integer;
begin
  if not mcad.tem_permissao(p_entidade, 'mensalidades.gerar') then
    raise exception 'Sem permissão';
  end if;
  select * into v_ent from mcad.entidades where id = p_entidade;
  insert into mcad.mensalidades (entidade_id, associado_id, competencia, valor, vencimento)
  select a.entidade_id, a.id, v_comp,
         coalesce(a.valor_mensalidade, v_ent.valor_mensalidade_padrao),
         v_comp + (v_ent.dia_vencimento - 1)
  from mcad.associados a
  where a.entidade_id = p_entidade and a.status in ('ativo','inadimplente') and not a.isento
    and a.anonimizado_em is null
  on conflict (associado_id, competencia) do nothing;
  get diagnostics v_qtd = row_count;
  return v_qtd;
end $$;

-- Recalcula inadimplência: N+ mensalidades vencidas em aberto => inadimplente; quitou => ativo
create or replace function mcad.atualizar_inadimplencia(p_entidade uuid)
returns table (novos_inadimplentes integer, regularizados integer)
language plpgsql security definer set search_path = '' as $$
declare v_n smallint; v_ina integer; v_reg integer;
begin
  if auth.uid() is not null and not mcad.tem_permissao(p_entidade, 'situacao.alterar') then
    raise exception 'Sem permissão';
  end if;
  select meses_para_inadimplencia into v_n from mcad.entidades where id = p_entidade;

  perform set_config('app.motivo_status', 'Automático: ' || v_n || ' ou mais mensalidades vencidas', true);
  update mcad.associados a set status = 'inadimplente'
  where a.entidade_id = p_entidade and a.status = 'ativo'
    and (select count(*) from mcad.mensalidades m
         where m.associado_id = a.id and m.status = 'aberta' and m.vencimento < current_date) >= v_n;
  get diagnostics v_ina = row_count;

  perform set_config('app.motivo_status', 'Automático: mensalidades regularizadas', true);
  update mcad.associados a set status = 'ativo'
  where a.entidade_id = p_entidade and a.status = 'inadimplente'
    and (select count(*) from mcad.mensalidades m
         where m.associado_id = a.id and m.status = 'aberta' and m.vencimento < current_date) < v_n;
  get diagnostics v_reg = row_count;

  return query select v_ina, v_reg;
end $$;

-- Validação pública da carteirinha (QR Code): só nome, foto, situação e entidade
create or replace function mcad.validar_carteirinha(p_token uuid)
returns table (nome text, foto_path text, situacao text, valida_ate date, entidade text, numero integer)
language sql stable security definer set search_path = '' as $$
  select a.nome, a.foto_path,
         case when a.status = 'ativo' and (a.carteirinha_validade is null or a.carteirinha_validade >= current_date)
              then 'ATIVO' else 'INATIVO' end,
         a.carteirinha_validade, coalesce(e.sigla, e.nome), a.numero
  from mcad.associados a join mcad.entidades e on e.id = a.entidade_id
  where a.carteirinha_token = p_token and a.anonimizado_em is null
$$;

-- Portal: vincula o usuário logado ao cadastro pelo e-mail verificado
create or replace function mcad.vincular_meu_cadastro() returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_email text := lower(auth.jwt() ->> 'email');
begin
  if auth.uid() is null or v_email is null then return null; end if;
  select id into v_id from mcad.associados where user_id = auth.uid();
  if v_id is not null then return v_id; end if;
  update mcad.associados set user_id = auth.uid()
  where id = (select id from mcad.associados
              where lower(email) = v_email and user_id is null and anonimizado_em is null
              order by criado_em limit 1)
  returning id into v_id;
  return v_id;
end $$;

-- Portal: atualização direta de contatos/endereço; dados profissionais viram solicitação
create or replace function mcad.atualizar_meus_dados(p_dados jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_a mcad.associados;
  v_sens jsonb;
begin
  select * into v_a from mcad.associados where user_id = auth.uid();
  if v_a.id is null then raise exception 'Cadastro não encontrado'; end if;

  update mcad.associados set
    email = coalesce(p_dados ->> 'email', email),
    telefone = coalesce(p_dados ->> 'telefone', telefone),
    cep = coalesce(nullif(regexp_replace(p_dados ->> 'cep', '\D', '', 'g'), ''), cep),
    logradouro = coalesce(p_dados ->> 'logradouro', logradouro),
    numero_endereco = coalesce(p_dados ->> 'numero_endereco', numero_endereco),
    complemento = coalesce(p_dados ->> 'complemento', complemento),
    bairro = coalesce(p_dados ->> 'bairro', bairro),
    cidade = coalesce(p_dados ->> 'cidade', cidade),
    uf = coalesce(upper(p_dados ->> 'uf'), uf)
  where id = v_a.id;

  select jsonb_object_agg(key, value) into v_sens
  from jsonb_each(p_dados)
  where key in ('nome','data_nascimento','rg','empresa_id','empresa_nome','cargo','matricula','data_admissao','base_territorial')
    and value is distinct from coalesce(to_jsonb(v_a) -> key, 'null'::jsonb)
    and value <> '""'::jsonb;

  if v_sens is not null then
    insert into mcad.solicitacoes_alteracao (entidade_id, associado_id, campos)
    values (v_a.entidade_id, v_a.id, v_sens);
    return 'pendente';
  end if;
  return 'ok';
end $$;

-- Secretaria aprova/rejeita solicitação
create or replace function mcad.revisar_solicitacao(p_id uuid, p_aprovar boolean, p_obs text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_s mcad.solicitacoes_alteracao; c jsonb;
begin
  select * into v_s from mcad.solicitacoes_alteracao where id = p_id and status = 'pendente';
  if v_s.id is null then raise exception 'Solicitação não encontrada'; end if;
  if not mcad.tem_permissao(v_s.entidade_id, 'solicitacoes.aprovar') then
    raise exception 'Sem permissão';
  end if;
  if p_aprovar then
    c := v_s.campos;
    update mcad.associados set
      nome = coalesce(c ->> 'nome', nome),
      data_nascimento = coalesce((c ->> 'data_nascimento')::date, data_nascimento),
      rg = coalesce(c ->> 'rg', rg),
      empresa_id = coalesce((c ->> 'empresa_id')::uuid, empresa_id),
      cargo = coalesce(c ->> 'cargo', cargo),
      matricula = coalesce(c ->> 'matricula', matricula),
      data_admissao = coalesce((c ->> 'data_admissao')::date, data_admissao),
      base_territorial = coalesce(c ->> 'base_territorial', base_territorial)
    where id = v_s.associado_id;
  end if;
  update mcad.solicitacoes_alteracao
     set status = case when p_aprovar then 'aprovada' else 'rejeitada' end::mcad.status_solicitacao,
         observacao = p_obs, revisado_por = auth.uid(), revisado_em = now()
   where id = p_id;
end $$;

-- Registro de visualização/exportação (LGPD)
create or replace function mcad.registrar_acesso(p_entidade uuid, p_acao text, p_tabela text, p_registro uuid, p_detalhes jsonb default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_acao not in ('visualizacao','exportacao') then raise exception 'Ação inválida'; end if;
  if not mcad.eh_equipe(p_entidade) then raise exception 'Sem permissão'; end if;
  insert into mcad.auditoria (entidade_id, user_id, acao, tabela, registro_id, detalhes)
  values (p_entidade, auth.uid(), p_acao, p_tabela, p_registro, p_detalhes);
end $$;

-- Portal: aceite do termo vigente
create or replace function mcad.aceitar_termo(p_termo uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := mcad.meu_associado_id();
begin
  if v_id is null then raise exception 'Cadastro não encontrado'; end if;
  insert into mcad.consentimentos (associado_id, termo_id) values (v_id, p_termo)
  on conflict do nothing;
end $$;

-- =============================================================
-- RLS
-- =============================================================
alter table mcad.entidades enable row level security;
alter table mcad.perfis_acesso enable row level security;
alter table mcad.membros_equipe enable row level security;
alter table mcad.empresas enable row level security;
alter table mcad.associados enable row level security;
alter table mcad.historico_status enable row level security;
alter table mcad.solicitacoes_alteracao enable row level security;
alter table mcad.mensalidades enable row level security;
alter table mcad.termos_privacidade enable row level security;
alter table mcad.consentimentos enable row level security;
alter table mcad.solicitacoes_titular enable row level security;
alter table mcad.auditoria enable row level security;

-- entidades
create policy "equipe ou associado vê a entidade" on mcad.entidades for select to authenticated
  using (mcad.membro_de(id)
         or id = (select entidade_id from mcad.associados where user_id = (select auth.uid())));
create policy "configurações editam a entidade" on mcad.entidades for update to authenticated
  using (mcad.tem_permissao(id, 'configuracoes.editar'));

-- perfis_acesso
create policy "equipe vê os perfis" on mcad.perfis_acesso for select to authenticated
  using (mcad.membro_de(entidade_id));
create policy "gestão de equipe cria perfis" on mcad.perfis_acesso for insert to authenticated
  with check (mcad.tem_permissao(entidade_id, 'equipe.gerir'));
create policy "gestão de equipe edita perfis" on mcad.perfis_acesso for update to authenticated
  using (mcad.tem_permissao(entidade_id, 'equipe.gerir'))
  with check (mcad.tem_permissao(entidade_id, 'equipe.gerir'));
create policy "gestão de equipe remove perfis" on mcad.perfis_acesso for delete to authenticated
  using (mcad.tem_permissao(entidade_id, 'equipe.gerir') and not administrador);

-- membros_equipe
create policy "usuário vê o próprio vínculo" on mcad.membros_equipe for select to authenticated
  using (user_id = (select auth.uid()) or mcad.tem_permissao(entidade_id, 'equipe.gerir'));
create policy "gestão de equipe cadastra usuários" on mcad.membros_equipe for insert to authenticated
  with check (mcad.tem_permissao(entidade_id, 'equipe.gerir'));
create policy "gestão de equipe edita usuários" on mcad.membros_equipe for update to authenticated
  using (mcad.tem_permissao(entidade_id, 'equipe.gerir'))
  with check (mcad.tem_permissao(entidade_id, 'equipe.gerir'));

-- empresas
create policy "equipe e associados veem empresas" on mcad.empresas for select to authenticated
  using (mcad.eh_equipe(entidade_id)
         or entidade_id = (select entidade_id from mcad.associados where user_id = (select auth.uid())));
create policy "cadastro cria empresas" on mcad.empresas for insert to authenticated
  with check (mcad.tem_permissao(entidade_id, 'associados.criar') or mcad.tem_permissao(entidade_id, 'associados.editar'));
create policy "cadastro edita empresas" on mcad.empresas for update to authenticated
  using (mcad.tem_permissao(entidade_id, 'associados.editar'));

-- associados
create policy "equipe vê associados" on mcad.associados for select to authenticated
  using (mcad.tem_permissao(entidade_id, 'associados.ver'));
create policy "associado vê o próprio cadastro" on mcad.associados for select to authenticated
  using (user_id = (select auth.uid()));
create policy "cadastra associados" on mcad.associados for insert to authenticated
  with check (mcad.tem_permissao(entidade_id, 'associados.criar'));
create policy "edita associados" on mcad.associados for update to authenticated
  using (mcad.tem_permissao(entidade_id, 'associados.editar'))
  with check (mcad.tem_permissao(entidade_id, 'associados.editar'));
-- Situação e carteirinha mudam só pelas funções alterar_status / atualizar_carteirinha.

-- historico_status
create policy "equipe vê histórico" on mcad.historico_status for select to authenticated
  using (exists (select 1 from mcad.associados a where a.id = associado_id and mcad.tem_permissao(a.entidade_id, 'associados.ver')));
create policy "associado vê o próprio histórico" on mcad.historico_status for select to authenticated
  using (associado_id = mcad.meu_associado_id());

-- solicitacoes_alteracao
create policy "equipe vê solicitações" on mcad.solicitacoes_alteracao for select to authenticated
  using (mcad.tem_permissao(entidade_id, 'solicitacoes.ver'));
create policy "associado vê as próprias solicitações" on mcad.solicitacoes_alteracao for select to authenticated
  using (associado_id = mcad.meu_associado_id());

-- mensalidades
create policy "equipe vê mensalidades" on mcad.mensalidades for select to authenticated
  using (mcad.tem_permissao(entidade_id, 'mensalidades.ver'));
create policy "associado vê as próprias mensalidades" on mcad.mensalidades for select to authenticated
  using (associado_id = mcad.meu_associado_id());
create policy "baixa de mensalidades" on mcad.mensalidades for update to authenticated
  using (mcad.tem_permissao(entidade_id, 'mensalidades.baixar'))
  with check (mcad.tem_permissao(entidade_id, 'mensalidades.baixar'));
-- Novas cobranças só pela função gerar_mensalidades.

-- termos
create policy "termos visíveis a equipe e associados" on mcad.termos_privacidade for select to authenticated
  using (mcad.eh_equipe(entidade_id)
         or entidade_id = (select entidade_id from mcad.associados where user_id = (select auth.uid())));
create policy "configurações publicam termos" on mcad.termos_privacidade for insert to authenticated
  with check (mcad.tem_permissao(entidade_id, 'configuracoes.editar'));

-- consentimentos
create policy "associado vê os próprios consentimentos" on mcad.consentimentos for select to authenticated
  using (associado_id = mcad.meu_associado_id());
create policy "LGPD vê consentimentos" on mcad.consentimentos for select to authenticated
  using (exists (select 1 from mcad.associados a where a.id = associado_id
                 and mcad.tem_permissao(a.entidade_id, 'lgpd.tratar')));

-- solicitações do titular (LGPD)
create policy "associado cria pedido LGPD" on mcad.solicitacoes_titular for insert to authenticated
  with check (associado_id = mcad.meu_associado_id()
              and entidade_id = (select entidade_id from mcad.associados where id = associado_id));
create policy "associado vê os próprios pedidos" on mcad.solicitacoes_titular for select to authenticated
  using (associado_id = mcad.meu_associado_id());
create policy "LGPD vê pedidos" on mcad.solicitacoes_titular for select to authenticated
  using (mcad.tem_permissao(entidade_id, 'lgpd.tratar'));
create policy "LGPD responde pedidos" on mcad.solicitacoes_titular for update to authenticated
  using (mcad.tem_permissao(entidade_id, 'lgpd.tratar'))
  with check (mcad.tem_permissao(entidade_id, 'lgpd.tratar'));

-- auditoria: leitura por permissão; escrita apenas por triggers/RPCs
create policy "auditoria visível por permissão" on mcad.auditoria for select to authenticated
  using (mcad.tem_permissao(entidade_id, 'auditoria.ver'));

-- =============================================================
-- Permissões de RPC
-- =============================================================
grant select, insert, update, delete on all tables in schema mcad to authenticated;
grant all on all tables in schema mcad to service_role;
grant usage, select on all sequences in schema mcad to authenticated, service_role;
revoke execute on all functions in schema mcad from public, anon;
grant execute on all functions in schema mcad to service_role;
grant execute on function mcad.validar_carteirinha(uuid) to anon, authenticated;
grant execute on function
  mcad.mfa_ok(), mcad.membro_de(uuid), mcad.eh_equipe(uuid), mcad.tem_permissao(uuid, text),
  mcad.meu_associado_id(), mcad.sou_administrador(uuid), mcad.catalogo_permissoes(),
  mcad.alterar_status(uuid, mcad.status_filiacao, text),
  mcad.atualizar_carteirinha(uuid, text, boolean),
  mcad.gerar_mensalidades(uuid, date), mcad.atualizar_inadimplencia(uuid),
  mcad.vincular_meu_cadastro(), mcad.atualizar_meus_dados(jsonb),
  mcad.revisar_solicitacao(uuid, boolean, text),
  mcad.registrar_acesso(uuid, text, text, uuid, jsonb),
  mcad.aceitar_termo(uuid)
to authenticated;

-- =============================================================
-- Storage: fotos da carteirinha (bucket privado)
-- caminho: {entidade_id}/{associado_id}.jpg
-- =============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mcad-fotos', 'mcad-fotos', false, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "mcad: equipe lê fotos" on storage.objects for select to authenticated
  using (bucket_id = 'mcad-fotos' and mcad.tem_permissao(((storage.foldername(name))[1])::uuid, 'associados.ver'));
create policy "mcad: secretaria envia fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'mcad-fotos' and mcad.tem_permissao(((storage.foldername(name))[1])::uuid, 'carteirinha.gerir'));
create policy "mcad: secretaria substitui fotos" on storage.objects for update to authenticated
  using (bucket_id = 'mcad-fotos' and mcad.tem_permissao(((storage.foldername(name))[1])::uuid, 'carteirinha.gerir'));
create policy "mcad: associado lê a própria foto" on storage.objects for select to authenticated
  using (bucket_id = 'mcad-fotos' and name like '%/' || mcad.meu_associado_id()::text || '.%');
