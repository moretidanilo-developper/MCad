-- Mensagem de aniversário automática por WhatsApp (Meta Cloud API, modelo aprovado).
create table if not exists mcad.config_aniversario (
  entidade_id uuid primary key references mcad.entidades(id) on delete cascade,
  ativo boolean not null default false,
  texto text not null default '' check (length(texto) <= 1000),   -- com {nome}
  modelo_nome text check (modelo_nome is null or modelo_nome ~ '^[a-z0-9_]{1,200}$'),
  idioma text not null default 'pt_BR',
  modelo_status text not null default 'rascunho' check (modelo_status in ('rascunho', 'em_analise', 'aprovado', 'rejeitado')),
  modelo_motivo text,
  phone_number_id text check (phone_number_id is null or phone_number_id ~ '^[0-9]{5,30}$'),
  waba_id text check (waba_id is null or waba_id ~ '^[0-9]{5,30}$'),
  token_secret_id uuid,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid
);
alter table mcad.config_aniversario enable row level security;
create policy "configurações veem o aniversário" on mcad.config_aniversario for select to authenticated
  using (mcad.tem_permissao(entidade_id, 'configuracoes.editar'));
create policy "configurações cadastram o aniversário" on mcad.config_aniversario for insert to authenticated
  with check (mcad.tem_permissao(entidade_id, 'configuracoes.editar'));
create policy "configurações editam o aniversário" on mcad.config_aniversario for update to authenticated
  using (mcad.tem_permissao(entidade_id, 'configuracoes.editar'))
  with check (mcad.tem_permissao(entidade_id, 'configuracoes.editar'));

-- O token só muda pela função própria; o status do modelo só muda pelo servidor
create or replace function mcad.tg_config_aniversario() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and coalesce(current_setting('mcad.salvando_token', true), '') <> '1' then
    if tg_op = 'UPDATE' then
      new.token_secret_id := old.token_secret_id;
      new.modelo_status := old.modelo_status; new.modelo_nome := old.modelo_nome; new.modelo_motivo := old.modelo_motivo;
      -- Texto mudou: o modelo aprovado deixa de valer até nova aprovação
      if new.texto is distinct from old.texto then new.modelo_status := 'rascunho'; new.ativo := false; end if;
      if new.ativo and new.modelo_status <> 'aprovado' then new.ativo := false; end if;
    else
      new.token_secret_id := null; new.modelo_status := 'rascunho'; new.modelo_nome := null; new.ativo := false;
    end if;
  end if;
  new.atualizado_em := now();
  new.atualizado_por := coalesce(auth.uid(), new.atualizado_por);
  return new;
end $$;
drop trigger if exists config_aniversario_protecao on mcad.config_aniversario;
create trigger config_aniversario_protecao before insert or update on mcad.config_aniversario
for each row execute function mcad.tg_config_aniversario();

create or replace function mcad.salvar_token_aniversario(p_entidade uuid, p_token text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is not null and not mcad.tem_permissao(p_entidade, 'configuracoes.editar') then raise exception 'Sem permissão'; end if;
  if coalesce(p_token, '') = '' then raise exception 'Informe o token'; end if;
  select token_secret_id into v_id from mcad.config_aniversario where entidade_id = p_entidade;
  if not found then raise exception 'Salve primeiro a configuração'; end if;
  if v_id is null then
    v_id := vault.create_secret(p_token, 'mcad_aniv_' || p_entidade::text || '_' || gen_random_uuid()::text, 'Token do WhatsApp (aniversários) do Mcad');
    perform set_config('mcad.salvando_token', '1', true);
    update mcad.config_aniversario set token_secret_id = v_id where entidade_id = p_entidade;
    perform set_config('mcad.salvando_token', '', true);
  else
    perform vault.update_secret(v_id, p_token);
  end if;
end $$;

-- Servidor: credenciais completas (usa o token da confirmação do celular se for a mesma conta da Meta)
create or replace function mcad.credenciais_aniversario(p_entidade uuid)
returns table (ativo boolean, texto text, modelo_nome text, idioma text, modelo_status text,
               phone_number_id text, waba_id text, token text)
language sql stable security definer set search_path = '' as $$
  select c.ativo, c.texto, c.modelo_nome, c.idioma, c.modelo_status,
         coalesce(c.phone_number_id, m.parametros ->> 'phone_number_id'), c.waba_id,
         coalesce(s.decrypted_secret, case when m.provedor = 'whatsapp_meta' then sm.decrypted_secret end)
  from mcad.config_aniversario c
  left join vault.decrypted_secrets s on s.id = c.token_secret_id
  left join mcad.config_mensageria m on m.entidade_id = c.entidade_id
  left join vault.decrypted_secrets sm on sm.id = m.token_secret_id
  where c.entidade_id = p_entidade
$$;

-- Servidor: grava o modelo enviado à Meta e o status dele
create or replace function mcad.definir_modelo_aniversario(p_entidade uuid, p_nome text, p_status text, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update mcad.config_aniversario
  set modelo_nome = coalesce(p_nome, modelo_nome), modelo_status = p_status, modelo_motivo = p_motivo,
      ativo = case when p_status = 'aprovado' then ativo else false end
  where entidade_id = p_entidade;
end $$;

-- ---------- Envios ----------
create table if not exists mcad.envios_aniversario (
  id bigserial primary key,
  entidade_id uuid not null references mcad.entidades(id) on delete cascade,
  associado_id uuid not null references mcad.associados(id) on delete cascade,
  ano smallint not null,
  status text not null check (status in ('enviado', 'erro')),
  erro text,
  criado_em timestamptz not null default now(),
  unique (associado_id, ano)
);
create index if not exists envios_aniversario_entidade on mcad.envios_aniversario (entidade_id, criado_em desc);
alter table mcad.envios_aniversario enable row level security;
create policy "equipe vê envios de aniversário" on mcad.envios_aniversario for select to authenticated
  using (mcad.tem_permissao(entidade_id, 'associados.ver'));

-- Dia/mês de hoje em São Paulo; 29/02 é lembrado em 28/02 nos anos não bissextos
create or replace function mcad.faz_aniversario(p_nasc date, p_dia date) returns boolean
language sql immutable set search_path = '' as $$
  select p_nasc is not null and (
    (extract(month from p_nasc) = extract(month from p_dia) and extract(day from p_nasc) = extract(day from p_dia))
    or (extract(month from p_nasc) = 2 and extract(day from p_nasc) = 29 and extract(month from p_dia) = 2 and extract(day from p_dia) = 28
        and extract(day from (date_trunc('year', p_dia) + interval '2 months' - interval '1 day')) = 28)
  )
$$;

-- Servidor: quem recebe hoje (ativos/aposentados com celular, ainda sem envio neste ano)
create or replace function mcad.aniversariantes_para_enviar(p_entidade uuid)
returns table (associado_id uuid, nome text, telefone text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.nome, a.telefone
  from mcad.associados a
  where a.entidade_id = p_entidade and a.anonimizado_em is null
    and a.status in ('ativo', 'aposentado') and coalesce(a.telefone, '') <> ''
    and mcad.faz_aniversario(a.data_nascimento, (now() at time zone 'America/Sao_Paulo')::date)
    and not exists (select 1 from mcad.envios_aniversario e
                    where e.associado_id = a.id and e.ano = extract(year from (now() at time zone 'America/Sao_Paulo'))::smallint
                      and e.status = 'enviado')
  order by a.nome
  limit 500
$$;

create or replace function mcad.registrar_envio_aniversario(p_entidade uuid, p_associado uuid, p_status text, p_erro text)
returns void language sql security definer set search_path = '' as $$
  insert into mcad.envios_aniversario (entidade_id, associado_id, ano, status, erro)
  values (p_entidade, p_associado, extract(year from (now() at time zone 'America/Sao_Paulo'))::smallint, p_status, left(p_erro, 500))
  on conflict (associado_id, ano) do update set status = excluded.status, erro = excluded.erro, criado_em = now()
$$;

-- Servidor: clientes com envio ligado
create or replace function mcad.entidades_aniversario_ativo()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select c.entidade_id from mcad.config_aniversario c join mcad.entidades e on e.id = c.entidade_id
  where c.ativo and c.modelo_status = 'aprovado' and coalesce(e.ativo, true)
$$;

-- Tela: aniversariantes de um mês
create or replace function mcad.aniversariantes_do_mes(p_entidade uuid, p_mes int)
returns table (associado_id uuid, nome text, dia int, telefone text, status text, envio_status text, envio_erro text, envio_em timestamptz)
language sql stable security definer set search_path = '' as $$
  select a.id, a.nome, extract(day from a.data_nascimento)::int, a.telefone, a.status,
         e.status, e.erro, e.criado_em
  from mcad.associados a
  left join mcad.envios_aniversario e on e.associado_id = a.id and e.ano = extract(year from (now() at time zone 'America/Sao_Paulo'))::smallint
  where mcad.tem_permissao(p_entidade, 'associados.ver')
    and a.entidade_id = p_entidade and a.anonimizado_em is null
    and extract(month from a.data_nascimento) = p_mes
  order by 3, 2
$$;

revoke execute on function mcad.credenciais_aniversario(uuid), mcad.definir_modelo_aniversario(uuid, text, text, text),
  mcad.aniversariantes_para_enviar(uuid), mcad.registrar_envio_aniversario(uuid, uuid, text, text), mcad.entidades_aniversario_ativo(),
  mcad.tg_config_aniversario()
  from public, anon, authenticated;
grant execute on function mcad.credenciais_aniversario(uuid), mcad.definir_modelo_aniversario(uuid, text, text, text),
  mcad.aniversariantes_para_enviar(uuid), mcad.registrar_envio_aniversario(uuid, uuid, text, text), mcad.entidades_aniversario_ativo()
  to service_role;
revoke execute on function mcad.salvar_token_aniversario(uuid, text) from public, anon;
grant execute on function mcad.salvar_token_aniversario(uuid, text), mcad.aniversariantes_do_mes(uuid, int) to authenticated, service_role;
grant select, insert, update on mcad.config_aniversario to authenticated;
grant select on mcad.envios_aniversario to authenticated;
grant all on mcad.config_aniversario, mcad.envios_aniversario to service_role;
grant usage, select on all sequences in schema mcad to service_role;
