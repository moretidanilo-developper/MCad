-- Entrada por CPF + nascimento: conta de portal separada acessa só o próprio cadastro
begin;
insert into mcad.entidades (id, nome, portal_acesso) values ('00000000-0000-0000-0000-0000000000e1','T11','nascimento');
insert into mcad.associados (id, entidade_id, nome, cpf, data_nascimento, email)
values ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000e1','Fulano','52998224725','1990-07-04','f@x.com'),
       ('00000000-0000-0000-0000-0000000000a2','00000000-0000-0000-0000-0000000000e1','Outro','11144477735','1980-01-01',null);
set role service_role;
select resultado = 'ok' as ok_login from mcad.entrar_por_nascimento('00000000-0000-0000-0000-0000000000e1','52998224725','1990-07-04','9.9.9.9');
select mcad.vincular_associado_usuario('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000b1');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1',false), set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b1","aal":"aal1"}',false) \gset
select mcad.meu_associado_id() = '00000000-0000-0000-0000-0000000000a1' as meu_id;
select count(*) = 1 as so_o_proprio from mcad.associados;
select mcad.atualizar_meus_dados('{"cidade":"Mauá","nome":"Fulano de Tal"}') = 'pendente' as atualizou;
reset role;
select cidade = 'Mauá' as cidade_ok from mcad.associados where id = '00000000-0000-0000-0000-0000000000a1';
set role authenticated;
do $$ begin perform mcad.entrar_por_nascimento(null,'52998224725','1990-07-04',null); raise exception 'deveria negar'; exception when insufficient_privilege then null; end $$;
reset role;
rollback;
