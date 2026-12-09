-- =============================================================
-- E-mail (SMTP) próprio de cada cliente
-- A senha fica no Supabase Vault (criptografada); a tabela guarda só a referência.
-- Só o servidor do app (service_role) lê a senha, na hora de enviar.
-- =============================================================

create table mcad.config_email (
  entidade_id uuid primary key references mcad.entidades(id) on delete cascade,
  host text not null,
  porta integer not null default 587 check (porta between 1 and 65535),
  seguranca text not null default 'starttls' check (seguranca in ('ssl', 'starttls', 'nenhuma')),
  usuario text,
  remetente_nome text,
  remetente_email text not null check (remetente_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  senha_secret_id uuid,           -- vault.secrets.id
  ativo boolean not null default true,
  testado_em timestamptz,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references auth.users(id)
);
alter table mcad.config_email enable row level security;

create policy "configurações veem o e-mail" on mcad.config_email for select to authenticated
  using (mcad.tem_permissao(entidade_id, 'configuracoes.editar'));
create policy "configurações cadastram o e-mail" on mcad.config_email for insert to authenticated
  with check (mcad.tem_permissao(entidade_id, 'configuracoes.editar'));
create policy "configurações editam o e-mail" on mcad.config_email for update to authenticated
  using (mcad.tem_permissao(entidade_id, 'configuracoes.editar'))
  with check (mcad.tem_permissao(entidade_id, 'configuracoes.editar'));
create policy "configurações removem o e-mail" on mcad.config_email for delete to authenticated
  using (mcad.tem_permissao(entidade_id, 'configuracoes.editar'));

-- A referência da senha só muda pela função abaixo
create or replace function mcad.tg_config_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Fora de salvar_senha_email, ninguém logado altera a referência da senha
  if auth.uid() is not null and coalesce(current_setting('mcad.salvando_senha', true), '') <> '1' then
    if tg_op = 'UPDATE' then new.senha_secret_id := old.senha_secret_id; else new.senha_secret_id := null; end if;
  end if;
  new.atualizado_em := now();
  new.atualizado_por := coalesce(auth.uid(), new.atualizado_por);
  return new;
end $$;
create trigger config_email_protecao before insert or update on mcad.config_email
for each row execute function mcad.tg_config_email();

-- Grava (ou troca) a senha do SMTP no Vault
create or replace function mcad.salvar_senha_email(p_entidade uuid, p_senha text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is not null and not mcad.tem_permissao(p_entidade, 'configuracoes.editar') then
    raise exception 'Sem permissão';
  end if;
  if coalesce(p_senha, '') = '' then raise exception 'Informe a senha'; end if;
  select senha_secret_id into v_id from mcad.config_email where entidade_id = p_entidade;
  if not found then raise exception 'Salve primeiro o servidor de e-mail'; end if;
  if v_id is null then
    v_id := vault.create_secret(p_senha, 'mcad_smtp_' || p_entidade::text || '_' || gen_random_uuid()::text, 'Senha SMTP do Mcad');
    perform set_config('mcad.salvando_senha', '1', true);
    update mcad.config_email set senha_secret_id = v_id where entidade_id = p_entidade;
    perform set_config('mcad.salvando_senha', '', true);
  else
    perform vault.update_secret(v_id, p_senha);
  end if;
end $$;

-- Remove a configuração e a senha guardada
create or replace function mcad.remover_config_email(p_entidade uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is not null and not mcad.tem_permissao(p_entidade, 'configuracoes.editar') then
    raise exception 'Sem permissão';
  end if;
  delete from mcad.config_email where entidade_id = p_entidade returning senha_secret_id into v_id;
  if v_id is not null then delete from vault.secrets where id = v_id; end if;
end $$;

-- Credenciais completas, para o servidor do app enviar (somente service_role)
create or replace function mcad.credenciais_email(p_entidade uuid)
returns table (host text, porta integer, seguranca text, usuario text, senha text, remetente_nome text, remetente_email text)
language sql stable security definer set search_path = '' as $$
  select c.host, c.porta, c.seguranca, c.usuario, s.decrypted_secret, c.remetente_nome, c.remetente_email
  from mcad.config_email c
  left join vault.decrypted_secrets s on s.id = c.senha_secret_id
  where c.entidade_id = p_entidade and c.ativo
$$;

grant select, insert, update, delete on mcad.config_email to authenticated;
grant all on mcad.config_email to service_role;
revoke execute on function mcad.salvar_senha_email(uuid, text), mcad.remover_config_email(uuid),
  mcad.credenciais_email(uuid), mcad.tg_config_email() from public, anon, authenticated;
grant execute on function mcad.salvar_senha_email(uuid, text), mcad.remover_config_email(uuid) to authenticated, service_role;
grant execute on function mcad.credenciais_email(uuid) to service_role;
