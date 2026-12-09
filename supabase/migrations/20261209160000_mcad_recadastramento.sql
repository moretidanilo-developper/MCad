-- =============================================================
-- Campanha de recadastramento
-- O sindicato envia um e-mail a cada associado com o link do portal
-- (acesso por CPF + código). O associado confere/atualiza e confirma.
-- =============================================================

create table mcad.campanhas_recadastramento (
  id uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references mcad.entidades(id) on delete cascade,
  titulo text not null,
  mensagem text,
  prazo date,
  publico mcad.status_filiacao[] not null default '{ativo,inadimplente}',
  criado_por uuid references auth.users(id),
  criado_em timestamptz not null default now(),
  encerrada_em timestamptz
);
create index on mcad.campanhas_recadastramento (entidade_id, criado_em desc);

create table mcad.campanha_envios (
  id bigserial primary key,
  campanha_id uuid not null references mcad.campanhas_recadastramento(id) on delete cascade,
  associado_id uuid not null references mcad.associados(id) on delete cascade,
  email text,
  enviado_em timestamptz,
  erro text,
  confirmado_em timestamptz,
  unique (campanha_id, associado_id)
);
create index on mcad.campanha_envios (campanha_id) where enviado_em is null and erro is null;
create index on mcad.campanha_envios (associado_id) where confirmado_em is null;

alter table mcad.campanhas_recadastramento enable row level security;
alter table mcad.campanha_envios enable row level security;

create policy "equipe vê campanhas" on mcad.campanhas_recadastramento for select to authenticated
  using (mcad.tem_permissao(entidade_id, 'associados.ver'));
create policy "cadastro cria campanhas" on mcad.campanhas_recadastramento for insert to authenticated
  with check (mcad.tem_permissao(entidade_id, 'associados.editar'));
create policy "cadastro encerra campanhas" on mcad.campanhas_recadastramento for update to authenticated
  using (mcad.tem_permissao(entidade_id, 'associados.editar'))
  with check (mcad.tem_permissao(entidade_id, 'associados.editar'));
create policy "associado vê campanhas abertas" on mcad.campanhas_recadastramento for select to authenticated
  using (encerrada_em is null
         and entidade_id = (select entidade_id from mcad.associados where user_id = (select auth.uid())));

create policy "equipe vê envios" on mcad.campanha_envios for select to authenticated
  using (exists (select 1 from mcad.campanhas_recadastramento c
                 where c.id = campanha_id and mcad.tem_permissao(c.entidade_id, 'associados.ver')));
create policy "associado vê o próprio envio" on mcad.campanha_envios for select to authenticated
  using (associado_id = mcad.meu_associado_id());

-- Cria a campanha e a lista de destinatários (associados do público escolhido)
create or replace function mcad.criar_campanha_recadastramento(
  p_entidade uuid, p_titulo text, p_mensagem text, p_prazo date, p_publico mcad.status_filiacao[])
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not mcad.tem_permissao(p_entidade, 'associados.editar') then raise exception 'Sem permissão'; end if;
  if coalesce(trim(p_titulo), '') = '' then raise exception 'Informe o título'; end if;
  insert into mcad.campanhas_recadastramento (entidade_id, titulo, mensagem, prazo, publico, criado_por)
  values (p_entidade, trim(p_titulo), nullif(trim(p_mensagem), ''), p_prazo,
          coalesce(nullif(p_publico, '{}'), '{ativo,inadimplente}'), auth.uid())
  returning id into v_id;
  insert into mcad.campanha_envios (campanha_id, associado_id, email, erro)
  select v_id, a.id, lower(a.email), case when a.email is null or a.email = '' then 'Sem e-mail cadastrado' end
  from mcad.associados a
  where a.entidade_id = p_entidade and a.anonimizado_em is null
    and a.status = any(coalesce(nullif(p_publico, '{}'), '{ativo,inadimplente}'));
  return v_id;
end $$;

-- Próximo lote a enviar (o app envia e depois registra o resultado)
create or replace function mcad.proximo_lote_campanha(p_campanha uuid, p_qtd integer default 50)
returns table (envio_id bigint, email text, nome text)
language plpgsql security definer set search_path = '' as $$
declare v_ent uuid;
begin
  select entidade_id into v_ent from mcad.campanhas_recadastramento where id = p_campanha and encerrada_em is null;
  if v_ent is null then raise exception 'Campanha não encontrada ou encerrada'; end if;
  if not mcad.tem_permissao(v_ent, 'associados.editar') then raise exception 'Sem permissão'; end if;
  return query
  select e.id, e.email, a.nome
  from mcad.campanha_envios e join mcad.associados a on a.id = e.associado_id
  where e.campanha_id = p_campanha and e.enviado_em is null and e.erro is null and e.confirmado_em is null
  order by e.id
  limit least(greatest(p_qtd, 1), 200);
end $$;

create or replace function mcad.registrar_envios_campanha(p_campanha uuid, p_resultados jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v_ent uuid;
begin
  select entidade_id into v_ent from mcad.campanhas_recadastramento where id = p_campanha;
  if v_ent is null or not mcad.tem_permissao(v_ent, 'associados.editar') then raise exception 'Sem permissão'; end if;
  update mcad.campanha_envios e set
    enviado_em = case when r.ok then now() else e.enviado_em end,
    erro = case when r.ok then null else left(coalesce(r.erro, 'Falha no envio'), 300) end
  from jsonb_to_recordset(p_resultados) as r(id bigint, ok boolean, erro text)
  where e.id = r.id and e.campanha_id = p_campanha;
end $$;

-- Reenvia para quem teve erro (ex.: depois de corrigir o SMTP)
create or replace function mcad.reenviar_erros_campanha(p_campanha uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_ent uuid; v_qtd integer;
begin
  select entidade_id into v_ent from mcad.campanhas_recadastramento where id = p_campanha;
  if v_ent is null or not mcad.tem_permissao(v_ent, 'associados.editar') then raise exception 'Sem permissão'; end if;
  update mcad.campanha_envios e set erro = null, email = lower(a.email)
  from mcad.associados a
  where a.id = e.associado_id and e.campanha_id = p_campanha and e.erro is not null
    and e.confirmado_em is null and coalesce(a.email, '') <> '';
  get diagnostics v_qtd = row_count;
  return v_qtd;
end $$;

-- Portal: o associado confirma que os dados estão corretos (vale para as campanhas abertas)
create or replace function mcad.confirmar_recadastramento() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := mcad.meu_associado_id(); v_qtd integer;
begin
  if v_id is null then raise exception 'Cadastro não encontrado'; end if;
  update mcad.campanha_envios e set confirmado_em = now()
  from mcad.campanhas_recadastramento c
  where c.id = e.campanha_id and c.encerrada_em is null and e.associado_id = v_id and e.confirmado_em is null;
  get diagnostics v_qtd = row_count;
  return v_qtd;
end $$;

-- Resumo por campanha
create or replace function mcad.resumo_campanhas(p_entidade uuid)
returns table (id uuid, titulo text, prazo date, criado_em timestamptz, encerrada_em timestamptz,
               total bigint, enviados bigint, com_erro bigint, pendentes_envio bigint, confirmados bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not mcad.tem_permissao(p_entidade, 'associados.ver') then raise exception 'Sem permissão'; end if;
  return query
  select c.id, c.titulo, c.prazo, c.criado_em, c.encerrada_em,
    count(e.id), count(e.enviado_em), count(e.erro),
    count(*) filter (where e.id is not null and e.enviado_em is null and e.erro is null and e.confirmado_em is null),
    count(e.confirmado_em)
  from mcad.campanhas_recadastramento c left join mcad.campanha_envios e on e.campanha_id = c.id
  where c.entidade_id = p_entidade
  group by c.id order by c.criado_em desc;
end $$;

grant select, insert, update on mcad.campanhas_recadastramento to authenticated;
grant select on mcad.campanha_envios to authenticated;
grant all on mcad.campanhas_recadastramento, mcad.campanha_envios to service_role;
grant usage, select on all sequences in schema mcad to authenticated, service_role;
revoke execute on function
  mcad.criar_campanha_recadastramento(uuid, text, text, date, mcad.status_filiacao[]),
  mcad.proximo_lote_campanha(uuid, integer), mcad.registrar_envios_campanha(uuid, jsonb),
  mcad.reenviar_erros_campanha(uuid), mcad.confirmar_recadastramento(), mcad.resumo_campanhas(uuid)
from public, anon;
grant execute on function
  mcad.criar_campanha_recadastramento(uuid, text, text, date, mcad.status_filiacao[]),
  mcad.proximo_lote_campanha(uuid, integer), mcad.registrar_envios_campanha(uuid, jsonb),
  mcad.reenviar_erros_campanha(uuid), mcad.confirmar_recadastramento(), mcad.resumo_campanhas(uuid)
to authenticated, service_role;
