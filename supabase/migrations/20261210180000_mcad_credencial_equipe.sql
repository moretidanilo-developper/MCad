-- Credencial (antes "carteirinha"): a equipe também emite, pelo menu Credenciais.
-- Mesmos requisitos do autoatendimento, menos a confirmação dos dados (quem emite é a equipe).

create or replace function mcad.requisitos_credencial(p_associado uuid)
returns table (situacao_ok boolean, faltando text[], foto_ok boolean)
language plpgsql stable security definer set search_path = '' as $$
declare v_a mcad.associados;
begin
  select * into v_a from mcad.associados where id = p_associado and anonimizado_em is null;
  if v_a.id is null or not mcad.tem_permissao(v_a.entidade_id, 'associados.ver') then return; end if;
  return query select v_a.status in ('ativo', 'aposentado'),
    mcad.campos_faltando_carteirinha(v_a),
    coalesce(v_a.foto_path is not null and v_a.foto_atualizada_em > now() - interval '12 months', false);
end $$;

create or replace function mcad.emitir_credencial(p_associado uuid) returns date
language plpgsql security definer set search_path = '' as $$
declare v_a mcad.associados; v_meses smallint; v_val date;
begin
  select * into v_a from mcad.associados where id = p_associado and anonimizado_em is null;
  if v_a.id is null then raise exception 'Associado não encontrado.'; end if;
  if not mcad.tem_permissao(v_a.entidade_id, 'carteirinha.gerir') then raise exception 'Sem permissão para emitir credenciais.'; end if;
  if v_a.status not in ('ativo', 'aposentado') then raise exception 'A situação do associado não permite emitir a credencial.'; end if;
  if cardinality(mcad.campos_faltando_carteirinha(v_a)) > 0 then
    raise exception 'Complete o cadastro antes de emitir: %.', array_to_string(mcad.campos_faltando_carteirinha(v_a), ', ');
  end if;
  if v_a.foto_path is null or v_a.foto_atualizada_em is null or v_a.foto_atualizada_em < now() - interval '12 months' then
    raise exception 'Envie uma foto atual do associado antes de emitir.';
  end if;
  select validade_carteirinha_meses into v_meses from mcad.entidades where id = v_a.entidade_id;
  v_val := (current_date + make_interval(months => v_meses))::date;
  update mcad.associados set carteirinha_validade = v_val, carteirinha_token = gen_random_uuid(), carteirinha_emitida_em = now()
  where id = v_a.id;
  return v_val;
end $$;

-- Autoatendimento: mesmas regras, mensagens com o nome novo
create or replace function mcad.emitir_minha_carteirinha() returns date
language plpgsql security definer set search_path = '' as $$
declare v_a mcad.associados; v_meses smallint; v_val date;
begin
  select * into v_a from mcad.associados where id = mcad.meu_associado_id();
  if v_a.id is null then raise exception 'Cadastro não encontrado'; end if;
  if v_a.status not in ('ativo', 'aposentado') then raise exception 'Sua situação não permite emitir a credencial. Procure o sindicato.'; end if;
  if cardinality(mcad.campos_faltando_carteirinha(v_a)) > 0 then raise exception 'Preencha todos os dados obrigatórios.'; end if;
  if v_a.dados_confirmados_em is null or v_a.dados_confirmados_em < now() - interval '30 days' then raise exception 'Confirme seus dados antes de emitir.'; end if;
  if v_a.foto_path is null or v_a.foto_atualizada_em is null or v_a.foto_atualizada_em < now() - interval '12 months' then raise exception 'Envie uma foto atual.'; end if;
  select validade_carteirinha_meses into v_meses from mcad.entidades where id = v_a.entidade_id;
  v_val := (current_date + make_interval(months => v_meses))::date;
  update mcad.associados set carteirinha_validade = v_val, carteirinha_token = gen_random_uuid(), carteirinha_emitida_em = now()
  where id = v_a.id;
  return v_val;
end $$;

revoke execute on function mcad.requisitos_credencial(uuid), mcad.emitir_credencial(uuid) from public, anon;
grant execute on function mcad.requisitos_credencial(uuid), mcad.emitir_credencial(uuid) to authenticated;
