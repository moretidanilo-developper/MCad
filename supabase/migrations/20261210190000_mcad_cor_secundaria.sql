-- Segunda cor da identidade visual do cliente (usada na credencial junto com a cor principal)
alter table mcad.entidades
  add column if not exists cor_secundaria text check (cor_secundaria is null or cor_secundaria ~ '^#[0-9a-fA-F]{6}$');
