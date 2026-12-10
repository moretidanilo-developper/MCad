-- Aparência por cliente: cor principal, cor do cabeçalho, tema claro/escuro e logo.
-- O logo fica na própria linha (data URL de imagem já reduzida no navegador, até ~200 KB),
-- assim aparece no painel, no portal e na carteirinha sem depender de políticas novas no Storage.
alter table mcad.entidades
  add column if not exists cor_primaria text not null default '#1d4ed8'
    check (cor_primaria ~ '^#[0-9a-fA-F]{6}$'),
  add column if not exists cor_cabecalho text not null default '#ffffff'
    check (cor_cabecalho ~ '^#[0-9a-fA-F]{6}$'),
  add column if not exists tema text not null default 'claro'
    check (tema in ('claro', 'escuro')),
  add column if not exists logo text
    check (logo is null or (logo ~ '^data:image/(png|jpeg|webp);base64,' and length(logo) <= 280000));
