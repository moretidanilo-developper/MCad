\set ON_ERROR_STOP 0
set search_path = mcad, public;
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000c1','adm@c.com'),('00000000-0000-0000-0000-0000000000a1','assoc@c.com');
insert into mcad.entidades(id,nome,cnpj) values ('22222222-2222-2222-2222-222222222222','C','11222333000181');
insert into mcad.membros_equipe(entidade_id,user_id,nome,perfil_id) select e.id,'00000000-0000-0000-0000-0000000000c1','Adm',p.id from mcad.entidades e join mcad.perfis_acesso p on p.entidade_id=e.id and p.nome='Administrador';
insert into mcad.associados(id,entidade_id,nome,cpf,telefone,user_id) values ('33333333-3333-3333-3333-333333333333','22222222-2222-2222-2222-222222222222','Assoc','52998224725','11912345678','00000000-0000-0000-0000-0000000000a1');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c1',false), set_config('request.jwt.claims','{"aal":"aal2"}',false) \gset
\echo --- admin configura WhatsApp (secret forjado ignorado) e token
insert into mcad.config_mensageria(entidade_id,canal,provedor,parametros,token_secret_id) values ('22222222-2222-2222-2222-222222222222','whatsapp','whatsapp_meta','{"phone_number_id":"123"}',gen_random_uuid());
select token_secret_id is null as secret_ignorado from mcad.config_mensageria;
select mcad.salvar_token_mensageria('22222222-2222-2222-2222-222222222222','tok1');
\echo --- equipe não forja confirmação (esperado null)
update mcad.associados set telefone_confirmado='11912345678', telefone_confirmado_em=now() where id='33333333-3333-3333-3333-333333333333';
\echo --- authenticated não gera código nem lê credenciais (2 erros)
select * from mcad.gerar_codigo_telefone('33333333-3333-3333-3333-333333333333','whatsapp');
select * from mcad.credenciais_mensageria('22222222-2222-2222-2222-222222222222');
reset role;
select telefone_confirmado is null as nao_forjado from mcad.associados;
set role service_role;
select canal, provedor, token from mcad.credenciais_mensageria('22222222-2222-2222-2222-222222222222');
select codigo as cod from mcad.gerar_codigo_telefone('33333333-3333-3333-3333-333333333333','whatsapp') \gset
\echo --- segundo pedido em menos de 1 min (erro)
select * from mcad.gerar_codigo_telefone('33333333-3333-3333-3333-333333333333','whatsapp');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false) \gset
\echo --- associado não lê tabela de códigos (0 linhas ou erro)
select count(*) from mcad.codigos_telefone;
\echo --- código errado (f), certo (t)
select mcad.verificar_codigo_telefone('000000x');
select mcad.verificar_codigo_telefone(:'cod');
\echo --- reutilizar (erro)
select mcad.verificar_codigo_telefone(:'cod');
reset role;
select telefone_confirmado = telefone as confirmado from mcad.associados;
