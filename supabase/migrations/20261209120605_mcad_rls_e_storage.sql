-- Regras de acesso (RLS), permissões e storage do Mcad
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
  mcad.aceitar_termo(uuid), mcad.uuid_ou_nulo(text)
to authenticated;

-- =============================================================
-- Storage: fotos da carteirinha (bucket privado)
-- caminho: {entidade_id}/{associado_id}.jpg
-- =============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mcad-fotos', 'mcad-fotos', false, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "mcad: equipe lê fotos" on storage.objects for select to authenticated
  using (bucket_id = 'mcad-fotos' and mcad.tem_permissao(mcad.uuid_ou_nulo((storage.foldername(name))[1]), 'associados.ver'));
create policy "mcad: secretaria envia fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'mcad-fotos' and mcad.tem_permissao(mcad.uuid_ou_nulo((storage.foldername(name))[1]), 'carteirinha.gerir'));
create policy "mcad: secretaria substitui fotos" on storage.objects for update to authenticated
  using (bucket_id = 'mcad-fotos' and mcad.tem_permissao(mcad.uuid_ou_nulo((storage.foldername(name))[1]), 'carteirinha.gerir'));
create policy "mcad: associado lê a própria foto" on storage.objects for select to authenticated
  using (bucket_id = 'mcad-fotos' and name like '%/' || mcad.meu_associado_id()::text || '.%');
