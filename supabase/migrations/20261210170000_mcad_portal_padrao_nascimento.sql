-- Danilo (2026-12-10): o associado entra no portal (e emite a carteirinha) só com CPF +
-- data de nascimento, sem código por e-mail. Passa a ser o padrão e vale para os clientes atuais.
alter table mcad.entidades alter column portal_acesso set default 'nascimento';
update mcad.entidades set portal_acesso = 'nascimento' where portal_acesso = 'codigo';
