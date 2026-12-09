-- Testes manuais das permissões (rodar num Postgres com stubs de auth/storage ou num branch do Supabase).
-- Espera-se ERROR nas linhas marcadas com 'deve falhar'.
\set ON_ERROR_STOP 0
set search_path = mcad, public;
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000a0','adm@x.com'),('00000000-0000-0000-0000-0000000000a1','sec@x.com'),('00000000-0000-0000-0000-0000000000a2','fin@x.com'),('00000000-0000-0000-0000-0000000000a3','custom@x.com');
insert into entidades(id,nome,sigla,valor_mensalidade_padrao,meses_para_inadimplencia) values ('11111111-1111-1111-1111-111111111111','Sind','S',35,2);
select nome, administrador, cardinality(permissoes) from perfis_acesso order by nome;
begin;
insert into membros_equipe(entidade_id,user_id,nome,perfil_id) select '11111111-1111-1111-1111-111111111111', u, n, (select id from perfis_acesso where nome=pn)
 from (values ('00000000-0000-0000-0000-0000000000a0'::uuid,'Adm','Administrador'),('00000000-0000-0000-0000-0000000000a1'::uuid,'Sec','Secretaria'),('00000000-0000-0000-0000-0000000000a2'::uuid,'Fin','Financeiro')) v(u,n,pn);
commit;
-- perfil personalizado: só vê associados
insert into perfis_acesso(entidade_id,nome,permissoes) values ('11111111-1111-1111-1111-111111111111','Consulta',array['associados.ver']);
insert into membros_equipe(entidade_id,user_id,nome,perfil_id) values ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-0000000000a3','Cons',(select id from perfis_acesso where nome='Consulta'));
\echo '--- permissão desconhecida deve falhar'
insert into perfis_acesso(entidade_id,nome,permissoes) values ('11111111-1111-1111-1111-111111111111','X',array['foo.bar']);

set role authenticated;
-- secretaria
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false), set_config('request.jwt.claims','{"aal":"aal2"}',false) \gset
insert into associados(entidade_id,nome,cpf) values ('11111111-1111-1111-1111-111111111111','João','12345678909');
\echo '--- secretaria desfiliar deve falhar'
select alterar_status((select id from associados limit 1),'desfiliado','x');
\echo '--- secretaria gerar mensalidades deve falhar'
select gerar_mensalidades('11111111-1111-1111-1111-111111111111','2026-10-01');
\echo '--- secretaria criar perfil deve falhar (RLS)'
insert into perfis_acesso(entidade_id,nome,permissoes) values ('11111111-1111-1111-1111-111111111111','Hack',array['equipe.gerir']);
select atualizar_carteirinha((select id from associados limit 1), 'x/foto.jpg', true);
select foto_path from associados;
-- consulta
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a3',false) \gset
select count(*) consulta_ve_associados from associados;
\echo '--- consulta editar: 0 linhas'
update associados set nome='Y';
select nome from associados;
\echo '--- consulta alterar status deve falhar'
select alterar_status((select id from associados limit 1),'aposentado','x');
-- financeiro
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a2',false) \gset
select gerar_mensalidades('11111111-1111-1111-1111-111111111111','2026-10-01') gerou;
select count(*) fin_ve_auditoria from auditoria;
-- admin
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a0',false) \gset
select count(*) adm_ve_auditoria from auditoria;
update perfis_acesso set permissoes = array['associados.ver','associados.editar'] where nome='Consulta';
\echo '--- remover o único admin deve falhar'
update membros_equipe set ativo=false where nome='Adm';
select ativo from membros_equipe where nome='Adm';
-- admin promove secretaria a admin: ok
update membros_equipe set perfil_id=(select id from perfis_acesso where nome='Administrador') where nome='Sec';
update membros_equipe set ativo=false where nome='Adm';
select nome, ativo from membros_equipe order by nome;
