-- Senha provisória: enquanto a conta tiver app_metadata.mcad_trocar_senha = true
-- (definido só pelo servidor ao criar o acesso), a sessão não vale como sessão forte
-- da equipe, mesmo com 2FA. Assim nada do banco fica acessível antes da troca.
create or replace function mcad.mfa_ok() returns boolean
language sql stable set search_path = '' as $$
  select coalesce((auth.jwt() ->> 'aal') = 'aal2', false)
     and coalesce((auth.jwt() -> 'app_metadata' ->> 'mcad_trocar_senha') <> 'true', true)
$$;
