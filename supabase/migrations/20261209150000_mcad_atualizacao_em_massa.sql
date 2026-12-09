-- =============================================================
-- Atualização em massa de associados por planilha (pelo CPF)
-- Não altera CPF, RG, matrícula nem códigos do sistema (id, número,
-- token da carteirinha, vínculo de login). Célula vazia mantém o valor atual.
-- =============================================================

create or replace function mcad.atualizar_associados_em_massa(p_entidade uuid, p_linhas jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_qtd integer;
  v_pode_status boolean := mcad.tem_permissao(p_entidade, 'situacao.alterar');
  v_pode_desfiliar boolean := mcad.tem_permissao(p_entidade, 'situacao.desfiliar');
begin
  if not mcad.tem_permissao(p_entidade, 'associados.editar') then raise exception 'Sem permissão'; end if;
  if jsonb_typeof(p_linhas) <> 'array' or jsonb_array_length(p_linhas) > 10000 then
    raise exception 'Envie no máximo 10.000 linhas por vez';
  end if;
  perform set_config('app.motivo_status', 'Atualização por planilha', true);

  with r as (
    select x.* from jsonb_to_recordset(p_linhas) as x(
      cpf text, nome text, data_nascimento date, email text, telefone text, cep text, logradouro text,
      numero_endereco text, complemento text, bairro text, cidade text, uf text, empresa_id uuid, cargo text,
      data_admissao date, base_territorial text, status text, data_filiacao date, valor_mensalidade numeric, isento boolean)
  )
  update mcad.associados a set
    nome = coalesce(nullif(r.nome, ''), a.nome),
    data_nascimento = coalesce(r.data_nascimento, a.data_nascimento),
    email = coalesce(nullif(lower(r.email), ''), a.email),
    telefone = coalesce(nullif(r.telefone, ''), a.telefone),
    cep = coalesce(nullif(r.cep, ''), a.cep),
    logradouro = coalesce(nullif(r.logradouro, ''), a.logradouro),
    numero_endereco = coalesce(nullif(r.numero_endereco, ''), a.numero_endereco),
    complemento = coalesce(nullif(r.complemento, ''), a.complemento),
    bairro = coalesce(nullif(r.bairro, ''), a.bairro),
    cidade = coalesce(nullif(r.cidade, ''), a.cidade),
    uf = coalesce(nullif(upper(r.uf), ''), a.uf),
    empresa_id = coalesce(r.empresa_id, a.empresa_id),
    cargo = coalesce(nullif(r.cargo, ''), a.cargo),
    data_admissao = coalesce(r.data_admissao, a.data_admissao),
    base_territorial = coalesce(nullif(r.base_territorial, ''), a.base_territorial),
    data_filiacao = coalesce(r.data_filiacao, a.data_filiacao),
    valor_mensalidade = coalesce(r.valor_mensalidade, a.valor_mensalidade),
    isento = coalesce(r.isento, a.isento),
    status = case
      when r.status is null or r.status = '' or not v_pode_status then a.status
      when r.status = 'desfiliado' and not v_pode_desfiliar then a.status
      when r.status in ('ativo', 'inadimplente', 'desfiliado', 'aposentado') then r.status::mcad.status_filiacao
      else a.status end
  from r
  where a.entidade_id = p_entidade and a.cpf = r.cpf and a.anonimizado_em is null;
  get diagnostics v_qtd = row_count;
  return v_qtd;
end $$;

revoke execute on function mcad.atualizar_associados_em_massa(uuid, jsonb) from public, anon;
grant execute on function mcad.atualizar_associados_em_massa(uuid, jsonb) to authenticated, service_role;

-- Inadimplência padrão para clientes novos: 2 mensalidades vencidas (cada cliente ajusta em Configurações)
alter table mcad.entidades alter column meses_para_inadimplencia set default 2;
