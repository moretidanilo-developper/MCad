# Mcad · Gestão de Associados (MVP)

Produto da família Mdeploy. Sistema web para sindicatos: cadastro de associados com status de filiação, portal de autoatualização,
carteirinha digital com QR Code e controle de mensalidades. Feito para atender a LGPD desde o início.

**Stack:** Next.js 16 (App Router) + TypeScript + Tailwind 4 · Supabase (Postgres, Auth, Storage, RLS).

## Rodar em modo demonstração (sem banco)

Sem variáveis do Supabase, o app sobe com dados fictícios em memória.

```bash
npm install
npm run dev
```

Abra http://localhost:3000. Na tela de login aparecem botões para entrar como Administrador, Secretaria,
Financeiro, Diretoria ou como um associado de exemplo. Os dados voltam ao original quando o servidor reinicia.

## Rodar com o Supabase

1. Use um projeto Supabase (de preferência na região São Paulo). Tudo do Mcad fica no schema **`mcad`** e no bucket **`mcad-fotos`**, sem tocar em tabelas de outros sistemas.
2. Aplique `supabase/migrations/*.sql` (SQL Editor ou `supabase db push`).
3. Em Project Settings → Data API → **Exposed schemas**, adicione `mcad`.
4. Em Authentication → Email Templates → **Magic Link**, inclua `{{ .Token }}` para o associado receber o código de 6 dígitos.
5. Em Authentication → Multi-Factor, deixe **TOTP** habilitado (2FA obrigatório para a equipe).
6. Em Authentication → URL Configuration → **Redirect URLs**, adicione `https://mdeploy.com.br/mcad/**` (não altere o Site URL, que é de outro sistema do mesmo projeto).
7. Crie `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SECRET_KEY=sb_secret_...          # só no servidor
NEXT_PUBLIC_SITE_URL=https://mdeploy.com.br # só o domínio; usado no QR Code e nos convites
# NEXT_PUBLIC_BASE_PATH=/mcad               # padrão; use "" para rodar na raiz do domínio
```

Para o envio de e-mails da plataforma (convites a novos clientes, antes de cada cliente configurar o próprio SMTP), defina também:

```
SMTP_HOST=smtp.seudominio.com.br
SMTP_PORT=587
SMTP_SECURE=starttls          # ou ssl (465) ou nenhuma
SMTP_USER=...
SMTP_PASSWORD=...
SMTP_FROM_EMAIL=nao-responda@mdeploy.com.br
SMTP_FROM_NAME=Mcad
```

Cada cliente configura o próprio SMTP em Configurações → E-mail de envio (a senha fica criptografada no Supabase Vault). Sem nenhum SMTP, o Mcad usa o envio padrão do Supabase Auth.

O app roda no subcaminho `/mcad` (ex.: `http://localhost:3000/mcad` em desenvolvimento).

8. Cadastre o superadministrador da plataforma (o usuário precisa existir em Authentication → Users) e entre em `/mcad/entrar`. Ele é levado à área **Administração da plataforma**, onde cria os clientes (CNPJ) e convida o 1º administrador de cada um:

```sql
insert into mcad.superadmins (user_id, nome, email) values ('<id do usuário>', 'Nome', 'email@exemplo.com');
```

9. (Alternativa manual) Cadastre o sindicato e o primeiro administrador (o usuário precisa existir em Authentication → Users). Os perfis padrão (Administrador, Diretoria, Secretaria, Financeiro) são criados junto com o sindicato:

```sql
insert into mcad.entidades (nome, sigla, valor_mensalidade_padrao) values ('Sindicato X', 'SINDX', 35) returning id;
insert into mcad.membros_equipe (entidade_id, user_id, nome, email, perfil_id)
select '<id da entidade>', '<id do usuário>', 'Nome', 'email@exemplo.com', id
from mcad.perfis_acesso where entidade_id = '<id da entidade>' and administrador;
```

## Onde está cada coisa

| Área | Caminho |
| --- | --- |
| Login da equipe (senha + 2FA) | `src/app/entrar` |
| Painel: associados, importação, exportação | `src/app/painel/associados` |
| Mensalidades e inadimplência | `src/app/painel/mensalidades` |
| Validação de atualizações e pedidos LGPD | `src/app/painel/solicitacoes` |
| Equipe, regras do sindicato, termo de privacidade | `src/app/painel/equipe` |
| Auditoria | `src/app/painel/auditoria` |
| Portal do associado (login por CPF + código) | `src/app/portal` |
| Página pública do QR Code | `src/app/v/[token]` |
| Banco: tabelas, RLS, funções | `supabase/migrations` |
| Modo demonstração | `src/lib/demo` |

## Usuários e permissões

Cada usuário da equipe tem um **perfil de acesso**. O perfil define, área por área, o que a pessoa pode
fazer (ver, cadastrar, editar, importar, exportar, alterar situação, desfiliar, gerar cobranças, dar baixa,
aprovar atualizações, tratar pedidos LGPD, gerenciar usuários, editar configurações, ver auditoria).

- Todo sindicato novo já nasce com os perfis Administrador, Diretoria, Secretaria e Financeiro, que podem ser editados.
- Perfis novos podem ser criados do zero ou copiados de outro.
- Perfil **Administrador** tem acesso total. Só administradores criam ou concedem esse perfil, e o sistema não deixa o sindicato ficar sem nenhum administrador ativo.
- As permissões valem no banco (RLS), não só nas telas. O catálogo fica em `src/lib/permissoes.ts` e na função `mcad.catalogo_permissoes()`.

## Segurança e LGPD

- Regras de acesso por perfil no próprio banco (RLS); a equipe só acessa dados com 2FA verificado (`aal2`).
- Auditoria automática de criação/alteração, e registro de visualização e exportação de cadastros.
- QR Code mostra apenas nome, foto, número e situação. Nunca CPF ou dados financeiros.
- Fotos em bucket privado, servidas por link temporário.
- Associado aceita o termo de privacidade versionado, baixa os próprios dados e registra pedidos de exclusão/anonimização.

## Publicação na Cloudflare (mdeploy.com.br/mcad)

O app roda como Worker da Cloudflare via [OpenNext](https://opennext.js.org/cloudflare).

- `wrangler.jsonc`: Worker `mcad`, rotas `mdeploy.com.br/mcad` e `mdeploy.com.br/mcad/*` (o restante do domínio continua no site atual).
- `.env.production`: valores públicos usados no build (URL e chave publishable do Supabase, basePath, domínio).
- Secrets do Worker (Cloudflare > Workers > mcad > Settings > Variables and Secrets): `SUPABASE_SECRET_KEY` e, opcionalmente, `SMTP_*` da plataforma.
- Deploy manual: `npm run deploy`. Teste local no runtime da Cloudflare: `npm run preview`.
- `cacheComponents` está desligado porque ainda não é suportado pelo OpenNext na Cloudflare.
