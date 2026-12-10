-- Credencial emitida pela equipe (menu Credenciais)
begin;
insert into mcad.entidades (id, nome) values ('00000000-0000-0000-0000-0000000000e5','T15');
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000b5'), ('00000000-0000-0000-0000-0000000000b6');
insert into mcad.perfis_acesso (id, entidade_id, nome, permissoes) values ('00000000-0000-0000-0000-0000000000f5','00000000-0000-0000-0000-0000000000e5','Cred T15', array['associados.ver','carteirinha.gerir']);
insert into mcad.membros_equipe (entidade_id, user_id, nome, perfil_id, ativo)
values ('00000000-0000-0000-0000-0000000000e5', '00000000-0000-0000-0000-0000000000b5', 'Sec', '00000000-0000-0000-0000-0000000000f5', true);
insert into mcad.empresas (entidade_id, nome) values ('00000000-0000-0000-0000-0000000000e5','Pref');
insert into mcad.associados (id, entidade_id, nome, cpf, status)
values ('00000000-0000-0000-0000-0000000000a5','00000000-0000-0000-0000-0000000000e5','Beltrano','52998224725','ativo');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b5',false), set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b5","aal":"aal2"}',false) \gset
select cardinality(faltando) > 0 and not foto_ok as pendente from mcad.requisitos_credencial('00000000-0000-0000-0000-0000000000a5');
do $$ begin perform mcad.emitir_credencial('00000000-0000-0000-0000-0000000000a5'); raise exception 'deveria recusar'; exception when raise_exception then if sqlerrm = 'deveria recusar' then raise; end if; raise notice '%', sqlerrm; end $$;
reset role;
update mcad.associados set data_nascimento='1990-01-01', telefone='11988887777', email='b@x.com', cep='09000000', logradouro='Rua', numero_endereco='1', bairro='C', cidade='SA', uf='SP',
  empresa_id = (select id from mcad.empresas where entidade_id='00000000-0000-0000-0000-0000000000e5' limit 1), foto_path='x.jpg', foto_atualizada_em=now()
where id='00000000-0000-0000-0000-0000000000a5';
set role authenticated;
select mcad.emitir_credencial('00000000-0000-0000-0000-0000000000a5') > current_date as emitiu;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b6',false), set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b6","aal":"aal2"}',false) \gset
select count(*) = 0 as nao_ve from mcad.requisitos_credencial('00000000-0000-0000-0000-0000000000a5');
do $$ begin perform mcad.emitir_credencial('00000000-0000-0000-0000-0000000000a5'); raise exception 'deveria recusar'; exception when raise_exception then if sqlerrm = 'deveria recusar' then raise; end if; end $$;
reset role;
rollback;
