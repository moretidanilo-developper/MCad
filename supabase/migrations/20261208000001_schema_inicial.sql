-- =============================================================
-- MVP Gestão de Associados — schema inicial (multi-entidade)
-- =============================================================

create extension if not exists pgcrypto with schema extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- ---------- Tipos ----------
create type public.papel_equipe as enum ('admin', 'diretoria', 'secretaria', 'financeiro');
create type public.status_filiacao as enum ('ativo', 'inadimplente', 'desfiliado', 'aposentado');
create type public.status_mensalidade as enum ('aberta', 'paga', 'cancelada');
create type public.status_solicitacao as enum ('pendente', 'aprovada', 'rejeitada');

-- ---------- Entidades (sindicatos) ----------
create table public.entidades (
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

-- ---------- Equipe interna ----------
create table public.membros_equipe (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  nome text not null,
  papel public.papel_equipe not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (entidade_id, user_id)
);
create index on public.membros_equipe (user_id);

-- ---------- Empresas (empregadores) ----------
create table public.empresas (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades(id) on delete cascade,
  nome text not null,
  cnpj text,
  criado_em timestamptz not null default now(),
  unique (entidade_id, cnpj)
);
create index on public.empresas (entidade_id);

-- ---------- Associados ----------
create table public.associados (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades(id) on delete restrict,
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
  empresa_id uuid references public.empresas(id) on delete set null,
  cargo text,
  matricula text,
  data_admissao date,
  base_territorial text,
  -- filiação
  status public.status_filiacao not null default 'ativo',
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
create index on public.associados (entidade_id, status);
create index on public.associados (empresa_id);
create index associados_nome_trgm on public.associados using gin (nome extensions.gin_trgm_ops);
create index on public.associados (lower(email));

-- ---------- Histórico de status ----------
create table public.historico_status (
  id bigserial primary key,
  associado_id uuid not null references public.associados(id) on delete cascade,
  status_anterior public.status_filiacao,
  status_novo public.status_filiacao not null,
  motivo text,
  alterado_por uuid references auth.users(id),
  alterado_em timestamptz not null default now()
);
create index on public.historico_status (associado_id, alterado_em desc);

-- ---------- Solicitações de alteração (portal) ----------
create table public.solicitacoes_alteracao (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades(id) on delete cascade,
  associado_id uuid not null references public.associados(id) on delete cascade,
  campos jsonb not null,
  status public.status_solicitacao not null default 'pendente',
  observacao text,
  criado_em timestamptz not null default now(),
  revisado_por uuid references auth.users(id),
  revisado_em timestamptz
);
create index on public.solicitacoes_alteracao (entidade_id, status);

-- ---------- Mensalidades ----------
create table public.mensalidades (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades(id) on delete cascade,
  associado_id uuid not null references public.associados(id) on delete cascade,
  competencia date not null check (extract(day from competencia) = 1),
  valor numeric(10,2) not null check (valor >= 0),
  vencimento date not null,
  status public.status_mensalidade not null default 'aberta',
  pago_em date,
  valor_pago numeric(10,2),
  forma_pagamento text,
  baixado_por uuid references auth.users(id),
  observacao text,
  criado_em timestamptz not null default now(),
  unique (associado_id, competencia)
);
create index on public.mensalidades (entidade_id, competencia);
create index on public.mensalidades (entidade_id, status, vencimento);

-- ---------- LGPD: termos e consentimentos ----------
create table public.termos_privacidade (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades(id) on delete cascade,
  versao integer not null,
  texto text not null,
  publicado_em timestamptz not null default now(),
  unique (entidade_id, versao)
);

create table public.consentimentos (
  id bigserial primary key,
  associado_id uuid not null references public.associados(id) on delete cascade,
  termo_id uuid not null references public.termos_privacidade(id),
  aceito_em timestamptz not null default now(),
  canal text not null default 'portal',
  ip text,
  unique (associado_id, termo_id)
);

create table public.solicitacoes_titular (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references public.entidades(id) on delete cascade,
  associado_id uuid not null references public.associados(id) on delete cascade,
  tipo text not null check (tipo in ('copia', 'exclusao', 'anonimizacao', 'outro')),
  descricao text,
  status public.status_solicitacao not null default 'pendente',
  criado_em timestamptz not null default now(),
  respondido_em timestamptz,
  respondido_por uuid references auth.users(id)
);

-- ---------- Auditoria ----------
create table public.auditoria (
  id bigserial primary key,
  entidade_id uuid references public.entidades(id) on delete set null,
  user_id uuid,
  acao text not null,          -- insert | update | delete | visualizacao | exportacao
  tabela text,
  registro_id uuid,
  detalhes jsonb,
  ip text,
  criado_em timestamptz not null default now()
);
create index on public.auditoria (entidade_id, criado_em desc);
create index on public.auditoria (registro_id);

-- =============================================================
-- Funções auxiliares de autorização
-- =============================================================

-- Usuário interno com 2FA verificado? (aal2)
create or replace function public.mfa_ok() returns boolean
language sql stable set search_path = '' as $$
  select coalesce((auth.jwt() ->> 'aal') = 'aal2', false)
$$;

create or replace function public.papel_em(p_entidade uuid) returns public.papel_equipe
language sql stable security definer set search_path = '' as $$
  select m.papel from public.membros_equipe m
  where m.entidade_id = p_entidade and m.user_id = auth.uid() and m.ativo
$$;

-- Usuário interno com um dos papéis informados (e 2FA ativo)
create or replace function public.tem_papel(p_entidade uuid, p_papeis public.papel_equipe[])
returns boolean language sql stable security definer set search_path = '' as $$
  select public.mfa_ok() and exists (
    select 1 from public.membros_equipe m
    where m.entidade_id = p_entidade and m.user_id = auth.uid()
      and m.ativo and m.papel = any(p_papeis)
  )
$$;

create or replace function public.eh_equipe(p_entidade uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.tem_papel(p_entidade, array['admin','diretoria','secretaria','financeiro']::public.papel_equipe[])
$$;

create or replace function public.meu_associado_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select a.id from public.associados a where a.user_id = auth.uid()
$$;

-- =============================================================
-- Triggers
-- =============================================================

create or replace function public.tg_atualizado_em() returns trigger
language plpgsql set search_path = '' as $$
begin new.atualizado_em := now(); return new; end $$;

create trigger associados_atualizado_em before update on public.associados
for each row execute function public.tg_atualizado_em();

-- Número sequencial do associado por entidade
create or replace function public.tg_numero_associado() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.numero is null then
    perform pg_advisory_xact_lock(hashtext(new.entidade_id::text));
    select coalesce(max(numero), 0) + 1 into new.numero
    from public.associados where entidade_id = new.entidade_id;
  end if;
  return new;
end $$;

create trigger associados_numero before insert on public.associados
for each row execute function public.tg_numero_associado();

-- Histórico de status (motivo via set_config('app.motivo_status', ...))
create or replace function public.tg_historico_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.historico_status (associado_id, status_anterior, status_novo, motivo, alterado_por)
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

create trigger associados_historico after insert or update of status on public.associados
for each row execute function public.tg_historico_status();

-- Auditoria genérica de escrita
create or replace function public.tg_auditoria() returns trigger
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
  insert into public.auditoria (entidade_id, user_id, acao, tabela, registro_id, detalhes)
  values ((v_row ->> 'entidade_id')::uuid, auth.uid(), lower(tg_op), tg_table_name,
          (v_row ->> 'id')::uuid, v_det);
  return coalesce(new, old);
end $$;

create trigger auditoria_associados after insert or update or delete on public.associados
for each row execute function public.tg_auditoria();
create trigger auditoria_mensalidades after insert or update or delete on public.mensalidades
for each row execute function public.tg_auditoria();
create trigger auditoria_membros after insert or update or delete on public.membros_equipe
for each row execute function public.tg_auditoria();

-- =============================================================
-- RPCs de negócio
-- =============================================================

-- Altera status com motivo (secretaria/admin; desfiliação exige diretoria/admin)
create or replace function public.alterar_status(p_associado uuid, p_status public.status_filiacao, p_motivo text)
returns void language plpgsql security invoker set search_path = '' as $$
declare v_ent uuid;
begin
  select entidade_id into v_ent from public.associados where id = p_associado;
  if v_ent is null then raise exception 'Associado não encontrado'; end if;
  if p_status = 'desfiliado' and not public.tem_papel(v_ent, array['admin','diretoria']::public.papel_equipe[]) then
    raise exception 'Desfiliação precisa ser aprovada pela diretoria';
  end if;
  if coalesce(trim(p_motivo), '') = '' then raise exception 'Informe o motivo'; end if;
  perform set_config('app.motivo_status', p_motivo, true);
  update public.associados set status = p_status where id = p_associado;
  if not found then raise exception 'Sem permissão para alterar este associado'; end if;
end $$;

-- Gera as mensalidades de uma competência para todos os ativos/inadimplentes não isentos
create or replace function public.gerar_mensalidades(p_entidade uuid, p_competencia date)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_ent public.entidades; v_comp date := date_trunc('month', p_competencia)::date; v_qtd integer;
begin
  if not public.tem_papel(p_entidade, array['admin','financeiro']::public.papel_equipe[]) then
    raise exception 'Sem permissão';
  end if;
  select * into v_ent from public.entidades where id = p_entidade;
  insert into public.mensalidades (entidade_id, associado_id, competencia, valor, vencimento)
  select a.entidade_id, a.id, v_comp,
         coalesce(a.valor_mensalidade, v_ent.valor_mensalidade_padrao),
         v_comp + (v_ent.dia_vencimento - 1)
  from public.associados a
  where a.entidade_id = p_entidade and a.status in ('ativo','inadimplente') and not a.isento
    and a.anonimizado_em is null
  on conflict (associado_id, competencia) do nothing;
  get diagnostics v_qtd = row_count;
  return v_qtd;
end $$;

-- Recalcula inadimplência: N+ mensalidades vencidas em aberto => inadimplente; quitou => ativo
create or replace function public.atualizar_inadimplencia(p_entidade uuid)
returns table (novos_inadimplentes integer, regularizados integer)
language plpgsql security definer set search_path = '' as $$
declare v_n smallint; v_ina integer; v_reg integer;
begin
  if auth.uid() is not null and not public.tem_papel(p_entidade, array['admin','financeiro']::public.papel_equipe[]) then
    raise exception 'Sem permissão';
  end if;
  select meses_para_inadimplencia into v_n from public.entidades where id = p_entidade;

  perform set_config('app.motivo_status', 'Automático: ' || v_n || ' ou mais mensalidades vencidas', true);
  update public.associados a set status = 'inadimplente'
  where a.entidade_id = p_entidade and a.status = 'ativo'
    and (select count(*) from public.mensalidades m
         where m.associado_id = a.id and m.status = 'aberta' and m.vencimento < current_date) >= v_n;
  get diagnostics v_ina = row_count;

  perform set_config('app.motivo_status', 'Automático: mensalidades regularizadas', true);
  update public.associados a set status = 'ativo'
  where a.entidade_id = p_entidade and a.status = 'inadimplente'
    and (select count(*) from public.mensalidades m
         where m.associado_id = a.id and m.status = 'aberta' and m.vencimento < current_date) < v_n;
  get diagnostics v_reg = row_count;

  return query select v_ina, v_reg;
end $$;

-- Validação pública da carteirinha (QR Code): só nome, foto, situação e entidade
create or replace function public.validar_carteirinha(p_token uuid)
returns table (nome text, foto_path text, situacao text, valida_ate date, entidade text, numero integer)
language sql stable security definer set search_path = '' as $$
  select a.nome, a.foto_path,
         case when a.status = 'ativo' and (a.carteirinha_validade is null or a.carteirinha_validade >= current_date)
              then 'ATIVO' else 'INATIVO' end,
         a.carteirinha_validade, coalesce(e.sigla, e.nome), a.numero
  from public.associados a join public.entidades e on e.id = a.entidade_id
  where a.carteirinha_token = p_token and a.anonimizado_em is null
$$;

-- Portal: vincula o usuário logado ao cadastro pelo e-mail verificado
create or replace function public.vincular_meu_cadastro() returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_email text := lower(auth.jwt() ->> 'email');
begin
  if auth.uid() is null or v_email is null then return null; end if;
  select id into v_id from public.associados where user_id = auth.uid();
  if v_id is not null then return v_id; end if;
  update public.associados set user_id = auth.uid()
  where id = (select id from public.associados
              where lower(email) = v_email and user_id is null and anonimizado_em is null
              order by criado_em limit 1)
  returning id into v_id;
  return v_id;
end $$;

-- Portal: atualização direta de contatos/endereço; dados profissionais viram solicitação
create or replace function public.atualizar_meus_dados(p_dados jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_a public.associados;
  v_sens jsonb;
begin
  select * into v_a from public.associados where user_id = auth.uid();
  if v_a.id is null then raise exception 'Cadastro não encontrado'; end if;

  update public.associados set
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
    insert into public.solicitacoes_alteracao (entidade_id, associado_id, campos)
    values (v_a.entidade_id, v_a.id, v_sens);
    return 'pendente';
  end if;
  return 'ok';
end $$;

-- Secretaria aprova/rejeita solicitação
create or replace function public.revisar_solicitacao(p_id uuid, p_aprovar boolean, p_obs text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_s public.solicitacoes_alteracao; c jsonb;
begin
  select * into v_s from public.solicitacoes_alteracao where id = p_id and status = 'pendente';
  if v_s.id is null then raise exception 'Solicitação não encontrada'; end if;
  if not public.tem_papel(v_s.entidade_id, array['admin','secretaria']::public.papel_equipe[]) then
    raise exception 'Sem permissão';
  end if;
  if p_aprovar then
    c := v_s.campos;
    update public.associados set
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
  update public.solicitacoes_alteracao
     set status = case when p_aprovar then 'aprovada' else 'rejeitada' end::public.status_solicitacao,
         observacao = p_obs, revisado_por = auth.uid(), revisado_em = now()
   where id = p_id;
end $$;

-- Registro de visualização/exportação (LGPD)
create or replace function public.registrar_acesso(p_entidade uuid, p_acao text, p_tabela text, p_registro uuid, p_detalhes jsonb default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_acao not in ('visualizacao','exportacao') then raise exception 'Ação inválida'; end if;
  if not public.eh_equipe(p_entidade) then raise exception 'Sem permissão'; end if;
  insert into public.auditoria (entidade_id, user_id, acao, tabela, registro_id, detalhes)
  values (p_entidade, auth.uid(), p_acao, p_tabela, p_registro, p_detalhes);
end $$;

-- Portal: aceite do termo vigente
create or replace function public.aceitar_termo(p_termo uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := public.meu_associado_id();
begin
  if v_id is null then raise exception 'Cadastro não encontrado'; end if;
  insert into public.consentimentos (associado_id, termo_id) values (v_id, p_termo)
  on conflict do nothing;
end $$;

-- =============================================================
-- RLS
-- =============================================================
alter table public.entidades enable row level security;
alter table public.membros_equipe enable row level security;
alter table public.empresas enable row level security;
alter table public.associados enable row level security;
alter table public.historico_status enable row level security;
alter table public.solicitacoes_alteracao enable row level security;
alter table public.mensalidades enable row level security;
alter table public.termos_privacidade enable row level security;
alter table public.consentimentos enable row level security;
alter table public.solicitacoes_titular enable row level security;
alter table public.auditoria enable row level security;

-- entidades
create policy "equipe ou associado vê a entidade" on public.entidades for select to authenticated
  using (public.papel_em(id) is not null
         or id = (select entidade_id from public.associados where user_id = (select auth.uid())));
create policy "admin edita a entidade" on public.entidades for update to authenticated
  using (public.tem_papel(id, array['admin']::public.papel_equipe[]));

-- membros_equipe
create policy "usuário vê o próprio vínculo" on public.membros_equipe for select to authenticated
  using (user_id = (select auth.uid()) or public.tem_papel(entidade_id, array['admin']::public.papel_equipe[]));
create policy "admin gerencia equipe" on public.membros_equipe for all to authenticated
  using (public.tem_papel(entidade_id, array['admin']::public.papel_equipe[]))
  with check (public.tem_papel(entidade_id, array['admin']::public.papel_equipe[]));

-- empresas
create policy "equipe e associados veem empresas" on public.empresas for select to authenticated
  using (public.eh_equipe(entidade_id)
         or entidade_id = (select entidade_id from public.associados where user_id = (select auth.uid())));
create policy "secretaria gerencia empresas" on public.empresas for all to authenticated
  using (public.tem_papel(entidade_id, array['admin','secretaria']::public.papel_equipe[]))
  with check (public.tem_papel(entidade_id, array['admin','secretaria']::public.papel_equipe[]));

-- associados
create policy "equipe vê associados" on public.associados for select to authenticated
  using (public.eh_equipe(entidade_id));
create policy "associado vê o próprio cadastro" on public.associados for select to authenticated
  using (user_id = (select auth.uid()));
create policy "secretaria cadastra" on public.associados for insert to authenticated
  with check (public.tem_papel(entidade_id, array['admin','secretaria']::public.papel_equipe[]));
create policy "secretaria edita" on public.associados for update to authenticated
  using (public.tem_papel(entidade_id, array['admin','secretaria']::public.papel_equipe[]))
  with check (public.tem_papel(entidade_id, array['admin','secretaria']::public.papel_equipe[]));
create policy "financeiro e diretoria alteram status" on public.associados for update to authenticated
  using (public.tem_papel(entidade_id, array['diretoria','financeiro']::public.papel_equipe[]))
  with check (public.tem_papel(entidade_id, array['diretoria','financeiro']::public.papel_equipe[]));

-- historico_status
create policy "equipe vê histórico" on public.historico_status for select to authenticated
  using (exists (select 1 from public.associados a where a.id = associado_id and public.eh_equipe(a.entidade_id)));
create policy "associado vê o próprio histórico" on public.historico_status for select to authenticated
  using (associado_id = public.meu_associado_id());

-- solicitacoes_alteracao
create policy "secretaria vê solicitações" on public.solicitacoes_alteracao for select to authenticated
  using (public.tem_papel(entidade_id, array['admin','secretaria']::public.papel_equipe[]));
create policy "associado vê as próprias solicitações" on public.solicitacoes_alteracao for select to authenticated
  using (associado_id = public.meu_associado_id());

-- mensalidades
create policy "financeiro e diretoria veem mensalidades" on public.mensalidades for select to authenticated
  using (public.tem_papel(entidade_id, array['admin','diretoria','financeiro']::public.papel_equipe[]));
create policy "associado vê as próprias mensalidades" on public.mensalidades for select to authenticated
  using (associado_id = public.meu_associado_id());
create policy "financeiro gerencia mensalidades" on public.mensalidades for all to authenticated
  using (public.tem_papel(entidade_id, array['admin','financeiro']::public.papel_equipe[]))
  with check (public.tem_papel(entidade_id, array['admin','financeiro']::public.papel_equipe[]));

-- termos
create policy "termos visíveis a equipe e associados" on public.termos_privacidade for select to authenticated
  using (public.eh_equipe(entidade_id)
         or entidade_id = (select entidade_id from public.associados where user_id = (select auth.uid())));
create policy "admin publica termos" on public.termos_privacidade for insert to authenticated
  with check (public.tem_papel(entidade_id, array['admin']::public.papel_equipe[]));

-- consentimentos
create policy "associado vê os próprios consentimentos" on public.consentimentos for select to authenticated
  using (associado_id = public.meu_associado_id());
create policy "admin vê consentimentos" on public.consentimentos for select to authenticated
  using (exists (select 1 from public.associados a where a.id = associado_id
                 and public.tem_papel(a.entidade_id, array['admin','secretaria']::public.papel_equipe[])));

-- solicitações do titular (LGPD)
create policy "associado cria pedido LGPD" on public.solicitacoes_titular for insert to authenticated
  with check (associado_id = public.meu_associado_id()
              and entidade_id = (select entidade_id from public.associados where id = associado_id));
create policy "associado vê os próprios pedidos" on public.solicitacoes_titular for select to authenticated
  using (associado_id = public.meu_associado_id());
create policy "admin trata pedidos LGPD" on public.solicitacoes_titular for all to authenticated
  using (public.tem_papel(entidade_id, array['admin']::public.papel_equipe[]))
  with check (public.tem_papel(entidade_id, array['admin']::public.papel_equipe[]));

-- auditoria: só admin lê; escrita apenas por triggers/RPCs
create policy "admin lê auditoria" on public.auditoria for select to authenticated
  using (public.tem_papel(entidade_id, array['admin']::public.papel_equipe[]));

-- =============================================================
-- Permissões de RPC
-- =============================================================
revoke execute on all functions in schema public from public, anon;
grant execute on function public.validar_carteirinha(uuid) to anon, authenticated;
grant execute on function
  public.mfa_ok(), public.papel_em(uuid), public.tem_papel(uuid, public.papel_equipe[]),
  public.eh_equipe(uuid), public.meu_associado_id(),
  public.alterar_status(uuid, public.status_filiacao, text),
  public.gerar_mensalidades(uuid, date), public.atualizar_inadimplencia(uuid),
  public.vincular_meu_cadastro(), public.atualizar_meus_dados(jsonb),
  public.revisar_solicitacao(uuid, boolean, text),
  public.registrar_acesso(uuid, text, text, uuid, jsonb),
  public.aceitar_termo(uuid)
to authenticated;

-- =============================================================
-- Storage: fotos da carteirinha (bucket privado)
-- caminho: {entidade_id}/{associado_id}.jpg
-- =============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "equipe lê fotos" on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and public.eh_equipe(((storage.foldername(name))[1])::uuid));
create policy "secretaria envia fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and public.tem_papel(((storage.foldername(name))[1])::uuid, array['admin','secretaria']::public.papel_equipe[]));
create policy "secretaria substitui fotos" on storage.objects for update to authenticated
  using (bucket_id = 'fotos' and public.tem_papel(((storage.foldername(name))[1])::uuid, array['admin','secretaria']::public.papel_equipe[]));
create policy "associado lê a própria foto" on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and name like '%/' || public.meu_associado_id()::text || '.%');
