\set ON_ERROR_STOP 0
set search_path = mcad, public;
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000c1','adm@c.com'),('00000000-0000-0000-0000-0000000000c2','fin@c.com');
insert into mcad.entidades(id,nome,cnpj) values ('22222222-2222-2222-2222-222222222222','C','11222333000181');
insert into mcad.membros_equipe(entidade_id,user_id,nome,perfil_id) select e.id,'00000000-0000-0000-0000-0000000000c1','Adm',p.id from mcad.entidades e join mcad.perfis_acesso p on p.entidade_id=e.id and p.nome='Administrador';
insert into mcad.membros_equipe(entidade_id,user_id,nome,perfil_id) select e.id,'00000000-0000-0000-0000-0000000000c2','Fin',p.id from mcad.entidades e join mcad.perfis_acesso p on p.entidade_id=e.id and p.nome='Financeiro';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c1',false), set_config('request.jwt.claims','{"aal":"aal2"}',false) \gset
\echo --- admin configura SMTP e senha (tentando forjar secret id)
insert into mcad.config_email(entidade_id,host,remetente_email,senha_secret_id) values ('22222222-2222-2222-2222-222222222222','smtp.x.com','no@x.com',gen_random_uuid());
select senha_secret_id is null as secret_ignorado from mcad.config_email;
select mcad.salvar_senha_email('22222222-2222-2222-2222-222222222222','s3cr3t');
select mcad.salvar_senha_email('22222222-2222-2222-2222-222222222222','novo');
\echo --- authenticated não lê credenciais (esperado erro)
select * from mcad.credenciais_email('22222222-2222-2222-2222-222222222222');
\echo --- financeiro não vê config (0) nem grava senha (erro)
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c2',false) \gset
select count(*) from mcad.config_email;
select mcad.salvar_senha_email('22222222-2222-2222-2222-222222222222','x');
reset role;
set role service_role;
\echo --- service_role lê senha (novo)
select host, senha from mcad.credenciais_email('22222222-2222-2222-2222-222222222222');
reset role;
select count(*) as segredos from vault.secrets;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c1',false) \gset
select mcad.remover_config_email('22222222-2222-2222-2222-222222222222');
reset role;
select count(*) as segredos_apos_remover from vault.secrets;
