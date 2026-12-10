-- Portal: entrada por CPF + data de nascimento (opção de cada cliente), com limite de tentativas.
alter table mcad.entidades
  add column if not exists portal_acesso text not null default 'codigo'
    check (portal_acesso in ('codigo', 'nascimento'));

create table if not exists mcad.tentativas_portal (
  id bigserial primary key,
  chave text not null,            -- 'cpf:<cpf>' ou 'ip:<ip>'
  criado_em timestamptz not null default now()
);
create index if not exists tentativas_portal_chave on mcad.tentativas_portal (chave, criado_em desc);
alter table mcad.tentativas_portal enable row level security;  -- sem policies: só o servidor (service_role)

-- Confere CPF + nascimento. Devolve o cadastro, 'bloqueado' ou nada (dados não conferem).
-- Só o servidor chama (service_role), depois de criar a sessão do associado.
create or replace function mcad.entrar_por_nascimento(p_entidade uuid, p_cpf text, p_nascimento date, p_ip text)
returns table (resultado text, associado_id uuid, user_id uuid, email text, entidade_id uuid)
language plpgsql security definer set search_path = '' as $$
declare
  v_cpf text := regexp_replace(coalesce(p_cpf, ''), '\D', '', 'g');
  v_a mcad.associados;
begin
  delete from mcad.tentativas_portal where criado_em < now() - interval '1 day';
  if (select count(*) from mcad.tentativas_portal where chave = 'cpf:' || v_cpf and criado_em > now() - interval '1 hour') >= 5
     or (p_ip is not null and (select count(*) from mcad.tentativas_portal where chave = 'ip:' || p_ip and criado_em > now() - interval '1 hour') >= 20) then
    return query select 'bloqueado'::text, null::uuid, null::uuid, null::text, null::uuid;
    return;
  end if;

  select a.* into v_a
  from mcad.associados a
  join mcad.entidades e on e.id = a.entidade_id
  where a.cpf = v_cpf and a.anonimizado_em is null
    and e.portal_acesso = 'nascimento' and coalesce(e.ativo, true)
    and (p_entidade is null or a.entidade_id = p_entidade)
    and a.data_nascimento = p_nascimento
  order by a.criado_em desc
  limit 1;

  if v_a.id is null then
    insert into mcad.tentativas_portal (chave) values ('cpf:' || v_cpf);
    if p_ip is not null then insert into mcad.tentativas_portal (chave) values ('ip:' || p_ip); end if;
    return query select 'invalido'::text, null::uuid, null::uuid, null::text, null::uuid;
    return;
  end if;

  delete from mcad.tentativas_portal where chave = 'cpf:' || v_cpf;
  insert into mcad.auditoria (entidade_id, user_id, acao, tabela, registro_id, detalhes, ip)
  values (v_a.entidade_id, v_a.user_id, 'visualizacao', 'associados', v_a.id, jsonb_build_object('evento', 'entrada no portal por CPF e data de nascimento'), p_ip);
  return query select 'ok'::text, v_a.id, v_a.user_id, v_a.email, v_a.entidade_id;
end $$;

-- (vincular_associado_usuario definida mais abaixo)

-- Para a tela de entrada: como o cliente recebe os associados no portal
create or replace function mcad.portal_acesso_da_entidade(p_entidade uuid)
returns table (nome text, sigla text, portal_acesso text, logo text, cor_primaria text)
language sql stable security definer set search_path = '' as $$
  select e.nome, e.sigla, e.portal_acesso, e.logo, e.cor_primaria from mcad.entidades e
  where e.id = p_entidade and coalesce(e.ativo, true);
$$;

-- Conta de acesso própria para a entrada por nascimento: nunca reaproveita a conta de e-mail
-- (o login é compartilhado com outros sistemas, e CPF + nascimento não devem abrir essa conta).
alter table mcad.associados add column if not exists portal_user_id uuid unique;

create or replace function mcad.meu_associado_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select a.id from mcad.associados a
  where a.user_id = (select auth.uid()) or a.portal_user_id = (select auth.uid())
  order by (a.user_id = (select auth.uid())) desc nulls last
  limit 1
$$;

drop policy if exists "associado vê o próprio cadastro" on mcad.associados;
create policy "associado vê o próprio cadastro" on mcad.associados for select to authenticated
  using (user_id = (select auth.uid()) or portal_user_id = (select auth.uid()));

create or replace function mcad.atualizar_meus_dados(p_dados jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_a mcad.associados;
  v_sens jsonb;
begin
  select * into v_a from mcad.associados where id = mcad.meu_associado_id();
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

create or replace function mcad.vincular_associado_usuario(p_associado uuid, p_user uuid)
returns void language sql security definer set search_path = '' as $$
  update mcad.associados set portal_user_id = p_user where id = p_associado;
$$;

revoke execute on function mcad.entrar_por_nascimento(uuid, text, date, text), mcad.vincular_associado_usuario(uuid, uuid)
  from public, anon, authenticated;
grant execute on function mcad.entrar_por_nascimento(uuid, text, date, text), mcad.vincular_associado_usuario(uuid, uuid) to service_role;
grant execute on function mcad.portal_acesso_da_entidade(uuid) to anon, authenticated, service_role;
grant all on mcad.tentativas_portal to service_role;
grant usage, select on all sequences in schema mcad to service_role;
