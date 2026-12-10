\set ON_ERROR_STOP 1
begin;
select set_config('request.jwt.claims', '{"aal":"aal2","app_metadata":{"mcad_trocar_senha":true}}', true);
do $$ begin if mcad.mfa_ok() then raise exception 'flag deveria bloquear'; end if; end $$;
select set_config('request.jwt.claims', '{"aal":"aal2","app_metadata":{"mcad_trocar_senha":false}}', true);
do $$ begin if not mcad.mfa_ok() then raise exception 'false deveria liberar'; end if; end $$;
select set_config('request.jwt.claims', '{"aal":"aal2","app_metadata":{"provider":"email"}}', true);
do $$ begin if not mcad.mfa_ok() then raise exception 'sem flag deveria liberar'; end if; end $$;
select set_config('request.jwt.claims', '{"aal":"aal2"}', true);
do $$ begin if not mcad.mfa_ok() then raise exception 'sem app_metadata deveria liberar'; end if; end $$;
select set_config('request.jwt.claims', '{"aal":"aal1"}', true);
do $$ begin if mcad.mfa_ok() then raise exception 'aal1 deveria bloquear'; end if; end $$;
rollback;
select 'test14 ok';
