\set ON_ERROR_STOP 0
set search_path = mcad, public;
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000d1','a@d.com'),('00000000-0000-0000-0000-0000000000d2','f@d.com');
insert into mcad.entidades(id,nome) values ('33333333-3333-3333-3333-333333333333','D');
insert into mcad.membros_equipe(entidade_id,user_id,nome,perfil_id) select e.id,'00000000-0000-0000-0000-0000000000d1','Adm',p.id from mcad.entidades e join mcad.perfis_acesso p on p.entidade_id=e.id and p.nome='Administrador';
insert into mcad.membros_equipe(entidade_id,user_id,nome,perfil_id) select e.id,'00000000-0000-0000-0000-0000000000d2','Fin',p.id from mcad.entidades e join mcad.perfis_acesso p on p.entidade_id=e.id and p.nome='Financeiro';
insert into mcad.associados(entidade_id,nome,cpf,rg,matricula,email,cidade) select '33333333-3333-3333-3333-333333333333','Nome '||g, lpad(g::text,11,'0'),'RG'||g,'M'||g,'x'||g||'@a.com','Velha' from generate_series(1,5000) g;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',false), set_config('request.jwt.claims','{"aal":"aal2"}',false) \gset
\timing on
select mcad.atualizar_associados_em_massa('33333333-3333-3333-3333-333333333333',
  (select jsonb_agg(jsonb_build_object('cpf',lpad(g::text,11,'0'),'cidade','Nova','rg','X','matricula','Y','status', case when g=1 then 'aposentado' else '' end, 'nome','')) from generate_series(1,5000) g)) as atualizados;
\timing off
reset role;
select count(*) filter (where cidade='Nova') nova, count(*) filter (where rg like 'RG%') rg_mantido, count(*) filter (where matricula like 'M%') mat_mantida, count(*) filter (where nome like 'Nome %') nome_mantido from mcad.associados;
select status_novo, motivo from mcad.historico_status where status_anterior is not null;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d2',false) \gset
\echo --- financeiro sem associados.editar (erro)
select mcad.atualizar_associados_em_massa('33333333-3333-3333-3333-333333333333','[]');
