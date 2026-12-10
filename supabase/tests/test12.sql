-- Carteirinha emitida pelo associado: só com dados completos, confirmados e foto recente
begin;
insert into mcad.entidades (id, nome) values ('00000000-0000-0000-0000-0000000000e2','T12');
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000b3');
insert into mcad.associados (id, entidade_id, nome, cpf, user_id, status)
values ('00000000-0000-0000-0000-0000000000a3','00000000-0000-0000-0000-0000000000e2','Ciclano','52998224725','00000000-0000-0000-0000-0000000000b3','ativo');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b3',false), set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b3","aal":"aal1"}',false) \gset
select cardinality(faltando) = 10 and not dados_ok and not foto_ok as faltam_dez from mcad.requisitos_minha_carteirinha();
do $$ begin perform mcad.emitir_minha_carteirinha(); raise exception 'deveria recusar'; exception when raise_exception then if sqlerrm = 'deveria recusar' then raise; end if; end $$;
-- Preenche vazios (data de nascimento e empresa entram direto, sem solicitação)
select mcad.atualizar_meus_dados('{"data_nascimento":"1990-07-04","telefone":"11988887777","email":"c@x.com","cep":"09000000","logradouro":"Rua A","numero_endereco":"1","bairro":"Centro","cidade":"Santo André","uf":"sp","empresa_nome":"Prefeitura"}') = 'ok' as direto;
select cardinality(faltando) = 0 and dados_ok and not foto_ok as so_falta_foto from mcad.requisitos_minha_carteirinha();
reset role;
set role service_role;
select mcad.definir_minha_foto('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000e2/00000000-0000-0000-0000-0000000000a3.jpg');
reset role;
set role authenticated;
select mcad.emitir_minha_carteirinha() > current_date as emitiu;
-- Mudar a data de nascimento já preenchida vira solicitação
select mcad.atualizar_meus_dados('{"data_nascimento":"1991-01-01"}') = 'pendente' as pendente;
reset role;
select data_nascimento = '1990-07-04' and carteirinha_emitida_em is not null as conferido from mcad.associados where id = '00000000-0000-0000-0000-0000000000a3';
rollback;
