\set ON_ERROR_STOP 0
set search_path = mcad, public;
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000f0','super@x.com'),('00000000-0000-0000-0000-0000000000f1','adm@cli.com'),('00000000-0000-0000-0000-0000000000f2','zz@x.com');
insert into mcad.superadmins(user_id,nome) values ('00000000-0000-0000-0000-0000000000f0','Super');
-- como superadmin com 2FA
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f0',false), set_config('request.jwt.claims','{"aal":"aal2"}',false) \gset
\echo --- superadmin cria cliente
insert into mcad.entidades(nome,sigla,cnpj) values ('Sind A','SA','11222333000181') returning nome;
\echo --- cnpj inválido deve falhar
insert into mcad.entidades(nome,cnpj) values ('X','123');
select count(*) as perfis_criados from mcad.perfis_acesso;
reset role;
insert into mcad.membros_equipe(entidade_id,user_id,nome,email,perfil_id)
 select e.id,'00000000-0000-0000-0000-0000000000f1','Adm','adm@cli.com',p.id from mcad.entidades e join mcad.perfis_acesso p on p.entidade_id=e.id and p.administrador;
insert into mcad.associados(entidade_id,nome,cpf) select id,'Fulano','12345678901' from mcad.entidades;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f0',false), set_config('request.jwt.claims','{"aal":"aal2"}',false) \gset
\echo --- superadmin NÃO vê associados (esperado 0)
select count(*) from mcad.associados;
select nome, associados, usuarios, administradores from mcad.plataforma_clientes();
\echo --- superadmin sem 2FA não vê clientes (esperado erro)
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f0',false), set_config('request.jwt.claims','{"aal":"aal1"}',false) \gset
select count(*) from mcad.plataforma_clientes();
\echo --- admin do cliente vê associados (1) e não muda ativo/cnpj
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f1',false), set_config('request.jwt.claims','{"aal":"aal2"}',false) \gset
select count(*) from mcad.associados;
update mcad.entidades set ativo=false;
update mcad.entidades set nome='Sind A2' returning nome;
\echo --- usuário comum não lista clientes / não vira superadmin
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f2',false), set_config('request.jwt.claims','{"aal":"aal2"}',false) \gset
select count(*) from mcad.entidades;
insert into mcad.superadmins(user_id,nome) values ('00000000-0000-0000-0000-0000000000f2','eu');
\echo --- superadmin suspende; admin perde acesso (esperado 0)
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f0',false), set_config('request.jwt.claims','{"aal":"aal2"}',false) \gset
update mcad.entidades set ativo=false returning ativo;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f1',false), set_config('request.jwt.claims','{"aal":"aal2"}',false) \gset
select count(*) from mcad.associados;
reset role;
select acao, tabela from mcad.auditoria where tabela='entidades';
