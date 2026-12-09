-- =============================================================
-- Confirmação do celular do associado por código (WhatsApp ou SMS)
-- Cada cliente escolhe o canal e o provedor e informa as próprias credenciais.
-- O token do provedor fica no Supabase Vault; só o servidor do app (service_role) lê.
-- =============================================================

create table mcad.config_mensageria (
  entidade_id uuid primary key references mcad.entidades(id) on delete cascade,
  canal text not null default 'desligado' check (canal in ('whatsapp', 'sms', 'desligado')),
  -- whatsapp_meta | sms_mobizon | sms_comtele (novos provedores entram aqui e em src/lib/mensageria)
  provedor text not null check (provedor ~ '^[a-z0-9_]{3,40}$'),
  -- Parâmetros não secretos do provedor (ex.: phone_number_id e nome do modelo na Meta, remetente do SMS)
  parametros jsonb not null default '{}'::jsonb check (jsonb_typeof(parametros) = 'object'),
  token_secret_id uuid,           -- vault.secrets.id
  testado_em timestamptz,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references auth.users(id)
);
alter table mcad.config_mensageria enable row level security;

create policy "configurações veem a mensageria" on mcad.config_mensageria for select to authenticated
  using (mcad.tem_permissao(entidade_id, 'configuracoes.editar'));
create policy "configurações cadastram a mensageria" on mcad.config_mensageria for insert to authenticated
  with check (mcad.tem_permissao(entidade_id, 'configuracoes.editar'));
create policy "configurações editam a mensageria" on mcad.config_mensageria for update to authenticated
  using (mcad.tem_permissao(entidade_id, 'configuracoes.editar'))
  with check (mcad.tem_permissao(entidade_id, 'configuracoes.editar'));

create or replace function mcad.tg_config_mensageria() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and coalesce(current_setting('mcad.salvando_token', true), '') <> '1' then
    if tg_op = 'UPDATE' then new.token_secret_id := old.token_secret_id; else new.token_secret_id := null; end if;
  end if;
  new.atualizado_em := now();
  new.atualizado_por := coalesce(auth.uid(), new.atualizado_por);
  return new;
end $$;
create trigger config_mensageria_protecao before insert or update on mcad.config_mensageria
for each row execute function mcad.tg_config_mensageria();

create or replace function mcad.salvar_token_mensageria(p_entidade uuid, p_token text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is not null and not mcad.tem_permissao(p_entidade, 'configuracoes.editar') then
    raise exception 'Sem permissão';
  end if;
  if coalesce(p_token, '') = '' then raise exception 'Informe o token'; end if;
  select token_secret_id into v_id from mcad.config_mensageria where entidade_id = p_entidade;
  if not found then raise exception 'Salve primeiro o canal e o provedor'; end if;
  if v_id is null then
    v_id := vault.create_secret(p_token, 'mcad_msg_' || p_entidade::text || '_' || gen_random_uuid()::text, 'Token de WhatsApp/SMS do Mcad');
    perform set_config('mcad.salvando_token', '1', true);
    update mcad.config_mensageria set token_secret_id = v_id where entidade_id = p_entidade;
    perform set_config('mcad.salvando_token', '', true);
  else
    perform vault.update_secret(v_id, p_token);
  end if;
end $$;

create or replace function mcad.remover_config_mensageria(p_entidade uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is not null and not mcad.tem_permissao(p_entidade, 'configuracoes.editar') then
    raise exception 'Sem permissão';
  end if;
  delete from mcad.config_mensageria where entidade_id = p_entidade returning token_secret_id into v_id;
  if v_id is not null then delete from vault.secrets where id = v_id; end if;
end $$;

-- Credenciais completas, para o servidor do app enviar (somente service_role)
create or replace function mcad.credenciais_mensageria(p_entidade uuid)
returns table (canal text, provedor text, parametros jsonb, token text)
language sql stable security definer set search_path = '' as $$
  select c.canal, c.provedor, c.parametros, s.decrypted_secret
  from mcad.config_mensageria c
  left join vault.decrypted_secrets s on s.id = c.token_secret_id
  where c.entidade_id = p_entidade
$$;

-- ----------------------------------------------------------------
-- Celular confirmado do associado
-- Vale enquanto telefone_confirmado = telefone (mudou o número, precisa confirmar de novo).
-- ----------------------------------------------------------------
alter table mcad.associados
  add column telefone_confirmado text,
  add column telefone_confirmado_em timestamptz;

-- Ninguém logado grava a confirmação direto: só a verificação do código
create or replace function mcad.tg_proteger_confirmacao_telefone() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and coalesce(current_setting('mcad.confirmando_telefone', true), '') <> '1' then
    if tg_op = 'UPDATE' then
      new.telefone_confirmado := old.telefone_confirmado;
      new.telefone_confirmado_em := old.telefone_confirmado_em;
    else
      new.telefone_confirmado := null;
      new.telefone_confirmado_em := null;
    end if;
  end if;
  return new;
end $$;
create trigger associados_proteger_confirmacao before insert or update on mcad.associados
for each row execute function mcad.tg_proteger_confirmacao_telefone();

create table mcad.codigos_telefone (
  id bigserial primary key,
  associado_id uuid not null references mcad.associados(id) on delete cascade,
  telefone text not null,
  codigo_hash bytea not null,
  canal text not null,
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null default now() + interval '10 minutes',
  tentativas integer not null default 0,
  usado_em timestamptz
);
create index on mcad.codigos_telefone (associado_id, criado_em desc);
-- Sem policies: só as funções abaixo acessam
alter table mcad.codigos_telefone enable row level security;

-- Gera um código para o associado (chamada pelo servidor do app, que envia o código).
-- Limites: 1 código por minuto e 5 por hora para cada associado.
create or replace function mcad.gerar_codigo_telefone(p_associado uuid, p_canal text)
returns table (codigo text, telefone text)
language plpgsql security definer set search_path = '' as $$
declare v_tel text; v_codigo text; v_ultimo timestamptz; v_hora integer;
begin
  select a.telefone into v_tel from mcad.associados a where a.id = p_associado and a.anonimizado_em is null;
  if v_tel is null or length(regexp_replace(v_tel, '\D', '', 'g')) not between 10 and 13 then
    raise exception 'Cadastre um celular válido antes de confirmar';
  end if;
  select max(c.criado_em), count(*) filter (where c.criado_em > now() - interval '1 hour')
    into v_ultimo, v_hora from mcad.codigos_telefone c where c.associado_id = p_associado;
  if v_ultimo > now() - interval '60 seconds' then raise exception 'Aguarde um minuto para pedir outro código'; end if;
  if v_hora >= 5 then raise exception 'Muitos pedidos de código. Tente novamente em uma hora'; end if;

  v_codigo := lpad(((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint) % 1000000)::text, 6, '0');
  -- Invalida códigos anteriores ainda abertos
  update mcad.codigos_telefone c set usado_em = now()
  where c.associado_id = p_associado and c.usado_em is null;
  insert into mcad.codigos_telefone (associado_id, telefone, codigo_hash, canal)
  values (p_associado, v_tel, extensions.digest(v_codigo || ':' || p_associado::text, 'sha256'), p_canal);
  return query select v_codigo, v_tel;
end $$;

-- O associado digita o código no portal
create or replace function mcad.verificar_codigo_telefone(p_codigo text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_assoc uuid := mcad.meu_associado_id(); v_c mcad.codigos_telefone%rowtype;
begin
  if v_assoc is null then raise exception 'Cadastro não encontrado'; end if;
  select * into v_c from mcad.codigos_telefone c
  where c.associado_id = v_assoc and c.usado_em is null and c.expira_em > now()
  order by c.criado_em desc limit 1 for update;
  if not found then raise exception 'Código expirado. Peça um novo código'; end if;
  if v_c.tentativas >= 5 then
    update mcad.codigos_telefone set usado_em = now() where id = v_c.id;
    raise exception 'Muitas tentativas. Peça um novo código';
  end if;
  if v_c.codigo_hash <> extensions.digest(coalesce(trim(p_codigo), '') || ':' || v_assoc::text, 'sha256') then
    update mcad.codigos_telefone set tentativas = tentativas + 1 where id = v_c.id;
    return false;
  end if;
  update mcad.codigos_telefone set usado_em = now() where id = v_c.id;
  perform set_config('mcad.confirmando_telefone', '1', true);
  update mcad.associados set telefone_confirmado = v_c.telefone, telefone_confirmado_em = now()
  where id = v_assoc and telefone = v_c.telefone;
  perform set_config('mcad.confirmando_telefone', '', true);
  return true;
end $$;

grant select, insert, update on mcad.config_mensageria to authenticated;
grant all on mcad.config_mensageria, mcad.codigos_telefone to service_role;
grant usage, select on all sequences in schema mcad to service_role;
revoke execute on function mcad.salvar_token_mensageria(uuid, text), mcad.remover_config_mensageria(uuid),
  mcad.credenciais_mensageria(uuid), mcad.tg_config_mensageria(), mcad.tg_proteger_confirmacao_telefone(),
  mcad.gerar_codigo_telefone(uuid, text), mcad.verificar_codigo_telefone(text)
  from public, anon, authenticated;
grant execute on function mcad.salvar_token_mensageria(uuid, text), mcad.remover_config_mensageria(uuid),
  mcad.verificar_codigo_telefone(text) to authenticated, service_role;
grant execute on function mcad.credenciais_mensageria(uuid), mcad.gerar_codigo_telefone(uuid, text) to service_role;
