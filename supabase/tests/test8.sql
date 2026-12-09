\set ON_ERROR_STOP 0
set search_path = mcad, public;
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000e1','a@e.com'),('00000000-0000-0000-0000-0000000000e9','socio@e.com');
insert into mcad.entidades(id,nome) values ('44444444-4444-4444-4444-444444444444','E');
insert into mcad.membros_equipe(entidade_id,user_id,nome,perfil_id) select e.id,'00000000-0000-0000-0000-0000000000e1','Adm',p.id from mcad.entidades e join mcad.perfis_acesso p on p.entidade_id=e.id and p.administrador;
insert into mcad.associados(entidade_id,nome,cpf,email,status) select '44444444-4444-4444-4444-444444444444','N'||g,lpad(g::text,11,'0'), case when g%10=0 then null else 's'||g||'@x.com' end, case when g%50=0 then 'desfiliado'::mcad.status_filiacao else 'ativo' end from generate_series(1,5000) g;
update mcad.associados set user_id='00000000-0000-0000-0000-0000000000e9' where cpf='00000000001';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e1',false), set_config('request.jwt.claims','{"aal":"aal2"}',false) \gset
select mcad.criar_campanha_recadastramento('44444444-4444-4444-4444-444444444444','Recadastramento 2027','Atualize',null,null) as id \gset
select total, enviados, com_erro, pendentes_envio, confirmados from mcad.resumo_campanhas('44444444-4444-4444-4444-444444444444');
select count(*) as lote from mcad.proximo_lote_campanha(:'id', 50);
select mcad.registrar_envios_campanha(:'id', (select jsonb_agg(jsonb_build_object('id',envio_id,'ok',true)) from mcad.proximo_lote_campanha(:'id', 50)));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e9',false), set_config('request.jwt.claims','{"aal":"aal1"}',false) \gset
\echo --- associado vê a campanha e confirma
select titulo from mcad.campanhas_recadastramento;
select mcad.confirmar_recadastramento();
\echo --- associado não cria campanha (erro)
select mcad.criar_campanha_recadastramento('44444444-4444-4444-4444-444444444444','x',null,null,null);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e1',false), set_config('request.jwt.claims','{"aal":"aal2"}',false) \gset
select total, enviados, com_erro, pendentes_envio, confirmados from mcad.resumo_campanhas('44444444-4444-4444-4444-444444444444');
