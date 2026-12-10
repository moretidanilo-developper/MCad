-- Carteirinha emitida pelo próprio associado no portal.
-- Exige: situação ativa (ou aposentado), campos obrigatórios preenchidos, dados confirmados
-- nos últimos 30 dias e foto enviada nos últimos 12 meses.
alter table mcad.associados
  add column if not exists dados_confirmados_em timestamptz,
  add column if not exists foto_atualizada_em timestamptz,
  add column if not exists carteirinha_emitida_em timestamptz;

-- Campos obrigatórios que faltam (nomes como aparecem na tela)
create or replace function mcad.campos_faltando_carteirinha(a mcad.associados)
returns text[] language sql immutable set search_path = '' as $$
  select array_remove(array[
    case when coalesce(trim(a.nome), '') = '' then 'Nome completo' end,
    case when a.data_nascimento is null then 'Data de nascimento' end,
    case when coalesce(a.telefone, '') = '' then 'Celular' end,
    case when coalesce(a.email, '') = '' then 'E-mail' end,
    case when coalesce(a.cep, '') = '' then 'CEP' end,
    case when coalesce(trim(a.logradouro), '') = '' then 'Endereço' end,
    case when coalesce(trim(a.numero_endereco), '') = '' then 'Número' end,
    case when coalesce(trim(a.bairro), '') = '' then 'Bairro' end,
    case when coalesce(trim(a.cidade), '') = '' then 'Cidade' end,
    case when coalesce(trim(a.uf), '') = '' then 'UF' end,
    case when a.empresa_id is null then 'Empresa/Órgão' end
  ], null)
$$;

-- Portal: salvar ou confirmar os dados conta como "dados atualizados".
-- Campo pessoal/profissional VAZIO pode ser preenchido direto; mudar um valor existente vai para a secretaria.
create or replace function mcad.atualizar_meus_dados(p_dados jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_a mcad.associados;
  v_sens jsonb;
  v_empresa uuid;
  v_txt text;
begin
  select * into v_a from mcad.associados where id = mcad.meu_associado_id();
  if v_a.id is null then raise exception 'Cadastro não encontrado'; end if;

  -- Empresa/órgão vazio: procura pelo nome ou cria
  v_txt := nullif(trim(p_dados ->> 'empresa_nome'), '');
  if v_a.empresa_id is null and v_txt is not null then
    select id into v_empresa from mcad.empresas where entidade_id = v_a.entidade_id and lower(nome) = lower(v_txt) limit 1;
    if v_empresa is null then
      insert into mcad.empresas (entidade_id, nome) values (v_a.entidade_id, v_txt) returning id into v_empresa;
    end if;
  end if;

  update mcad.associados set
    email = coalesce(p_dados ->> 'email', email),
    telefone = coalesce(p_dados ->> 'telefone', telefone),
    cep = coalesce(nullif(regexp_replace(p_dados ->> 'cep', '\D', '', 'g'), ''), cep),
    logradouro = coalesce(p_dados ->> 'logradouro', logradouro),
    numero_endereco = coalesce(p_dados ->> 'numero_endereco', numero_endereco),
    complemento = coalesce(p_dados ->> 'complemento', complemento),
    bairro = coalesce(p_dados ->> 'bairro', bairro),
    cidade = coalesce(p_dados ->> 'cidade', cidade),
    uf = coalesce(upper(p_dados ->> 'uf'), uf),
    data_nascimento = coalesce(data_nascimento, nullif(p_dados ->> 'data_nascimento', '')::date),
    cargo = coalesce(nullif(trim(cargo), ''), nullif(trim(p_dados ->> 'cargo'), '')),
    data_admissao = coalesce(data_admissao, nullif(p_dados ->> 'data_admissao', '')::date),
    base_territorial = coalesce(nullif(trim(base_territorial), ''), nullif(trim(p_dados ->> 'base_territorial'), '')),
    empresa_id = coalesce(empresa_id, v_empresa),
    dados_confirmados_em = now()
  where id = v_a.id;

  -- Só vira solicitação o que muda um valor que já existia
  select jsonb_object_agg(key, value) into v_sens
  from jsonb_each(p_dados)
  where key in ('nome','data_nascimento','rg','empresa_id','empresa_nome','cargo','matricula','data_admissao','base_territorial')
    and value <> '""'::jsonb
    and value is distinct from coalesce(to_jsonb(v_a) -> key, 'null'::jsonb)
    and not (key in ('data_nascimento','cargo','data_admissao','base_territorial') and coalesce(to_jsonb(v_a) ->> key, '') = '')
    and not (key = 'empresa_nome' and v_a.empresa_id is null);

  if v_sens is not null then
    insert into mcad.solicitacoes_alteracao (entidade_id, associado_id, campos)
    values (v_a.entidade_id, v_a.id, v_sens);
    return 'pendente';
  end if;
  return 'ok';
end $$;

create or replace function mcad.confirmar_meus_dados() returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := mcad.meu_associado_id();
begin
  if v_id is null then raise exception 'Cadastro não encontrado'; end if;
  update mcad.associados set dados_confirmados_em = now() where id = v_id;
end $$;

-- Foto enviada pela equipe também conta como foto atualizada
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
    foto_atualizada_em = case when p_foto_path is not null then now() else foto_atualizada_em end,
    carteirinha_validade = case when p_renovar then (current_date + make_interval(months => v_meses))::date else carteirinha_validade end,
    carteirinha_token = case when p_renovar then gen_random_uuid() else carteirinha_token end
  where id = p_associado;
end $$;

-- Situação da emissão para a tela do portal
create or replace function mcad.requisitos_minha_carteirinha()
returns table (situacao_ok boolean, faltando text[], dados_ok boolean, foto_ok boolean)
language sql stable security definer set search_path = '' as $$
  select a.status in ('ativo', 'aposentado'),
         mcad.campos_faltando_carteirinha(a),
         coalesce(a.dados_confirmados_em > now() - interval '30 days', false),
         coalesce(a.foto_path is not null and a.foto_atualizada_em > now() - interval '12 months', false)
  from mcad.associados a where a.id = mcad.meu_associado_id()
$$;

create or replace function mcad.emitir_minha_carteirinha() returns date
language plpgsql security definer set search_path = '' as $$
declare v_a mcad.associados; v_meses smallint; v_val date;
begin
  select * into v_a from mcad.associados where id = mcad.meu_associado_id();
  if v_a.id is null then raise exception 'Cadastro não encontrado'; end if;
  if v_a.status not in ('ativo', 'aposentado') then raise exception 'Sua situação não permite emitir a carteirinha. Procure o sindicato.'; end if;
  if cardinality(mcad.campos_faltando_carteirinha(v_a)) > 0 then raise exception 'Preencha todos os dados obrigatórios.'; end if;
  if v_a.dados_confirmados_em is null or v_a.dados_confirmados_em < now() - interval '30 days' then raise exception 'Confirme seus dados antes de emitir.'; end if;
  if v_a.foto_path is null or v_a.foto_atualizada_em is null or v_a.foto_atualizada_em < now() - interval '12 months' then raise exception 'Envie uma foto atual.'; end if;
  select validade_carteirinha_meses into v_meses from mcad.entidades where id = v_a.entidade_id;
  v_val := (current_date + make_interval(months => v_meses))::date;
  update mcad.associados set carteirinha_validade = v_val, carteirinha_token = gen_random_uuid(), carteirinha_emitida_em = now()
  where id = v_a.id;
  return v_val;
end $$;

-- A foto do próprio associado é gravada pelo servidor (service_role) depois de conferir a sessão
create or replace function mcad.definir_minha_foto(p_associado uuid, p_foto_path text) returns void
language sql security definer set search_path = '' as $$
  update mcad.associados set foto_path = p_foto_path, foto_atualizada_em = now() where id = p_associado;
$$;

revoke execute on function mcad.definir_minha_foto(uuid, text) from public, anon, authenticated;
grant execute on function mcad.definir_minha_foto(uuid, text) to service_role;
grant execute on function mcad.confirmar_meus_dados(), mcad.requisitos_minha_carteirinha(), mcad.emitir_minha_carteirinha() to authenticated;
