set search_path = mcad, public;
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000f1','sa@x.com'),('00000000-0000-0000-0000-0000000000f2','nada@x.com');
insert into mcad.superadmins(user_id,nome) values ('00000000-0000-0000-0000-0000000000f1','SA');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f1',false), set_config('request.jwt.claims','{"aal":"aal2"}',false) \gset
\echo --- superadmin vê associados (1) e pode editar
select count(*) from mcad.associados;
update mcad.associados set cargo='Teste SA' where id='33333333-3333-3333-3333-333333333333';
select cargo from mcad.associados;
select mcad.tem_permissao('22222222-2222-2222-2222-222222222222','auditoria.ver');
\echo --- sem 2FA: nada (0)
select set_config('request.jwt.claims','{"aal":"aal1"}',false) \gset
select count(*) from mcad.associados;
\echo --- usuário comum: nada (0)
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f2',false), set_config('request.jwt.claims','{"aal":"aal2"}',false) \gset
select count(*) from mcad.associados;
reset role;
