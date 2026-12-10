-- Aniversários: regra de data, quem recebe e proteção da configuração
begin;
select mcad.faz_aniversario('1990-12-10', '2026-12-10') and not mcad.faz_aniversario('1990-12-11', '2026-12-10') as dia;
select mcad.faz_aniversario('2000-02-29', '2027-02-28') and not mcad.faz_aniversario('2000-02-29', '2028-02-28') and mcad.faz_aniversario('2000-02-29', '2028-02-29') as bissexto;
insert into mcad.entidades (id, nome) values ('00000000-0000-0000-0000-0000000000e4','T13');
insert into mcad.associados (id, entidade_id, nome, cpf, data_nascimento, telefone, status) values
 ('00000000-0000-0000-0000-0000000000a4','00000000-0000-0000-0000-0000000000e4','Hoje', '52998224725', (now() at time zone 'America/Sao_Paulo')::date - interval '30 years', '11988887777', 'ativo'),
 ('00000000-0000-0000-0000-0000000000a5','00000000-0000-0000-0000-0000000000e4','SemFone', '11144477735', (now() at time zone 'America/Sao_Paulo')::date - interval '40 years', null, 'ativo'),
 ('00000000-0000-0000-0000-0000000000a6','00000000-0000-0000-0000-0000000000e4','Desfiliado', '39053344705', (now() at time zone 'America/Sao_Paulo')::date - interval '20 years', '11977776666', 'desfiliado');
select count(*) = 1 as so_um from mcad.aniversariantes_para_enviar('00000000-0000-0000-0000-0000000000e4');
select mcad.registrar_envio_aniversario('00000000-0000-0000-0000-0000000000e4','00000000-0000-0000-0000-0000000000a4','enviado',null);
select count(*) = 0 as nao_repete from mcad.aniversariantes_para_enviar('00000000-0000-0000-0000-0000000000e4');
-- Usuário não liga o envio sem modelo aprovado
insert into mcad.config_aniversario (entidade_id, texto) values ('00000000-0000-0000-0000-0000000000e4', 'Feliz aniversário, {nome}!');
select mcad.definir_modelo_aniversario('00000000-0000-0000-0000-0000000000e4', 'aniversario_1', 'aprovado', null);
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000c9') on conflict do nothing;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c9',false), set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c9"}',false) \gset
update mcad.config_aniversario set ativo = true where entidade_id = '00000000-0000-0000-0000-0000000000e4';
select ativo as liga_aprovado from mcad.config_aniversario where entidade_id = '00000000-0000-0000-0000-0000000000e4';
update mcad.config_aniversario set texto = 'Parabéns, {nome}!' where entidade_id = '00000000-0000-0000-0000-0000000000e4';
select not ativo and modelo_status = 'rascunho' as texto_novo_desliga from mcad.config_aniversario where entidade_id = '00000000-0000-0000-0000-0000000000e4';
update mcad.config_aniversario set ativo = true, modelo_status = 'aprovado' where entidade_id = '00000000-0000-0000-0000-0000000000e4';
select not ativo as nao_burla from mcad.config_aniversario where entidade_id = '00000000-0000-0000-0000-0000000000e4';
rollback;
