import "server-only";
import { enviarEmail, temSmtp } from "@/lib/email/enviar";
import { emailAcessoLiberado, emailConvite } from "@/lib/email/modelos";
import { urlPublica } from "@/lib/qr";
import { createAdminClient } from "@/lib/supabase/admin";

async function acharUsuario(email: string) {
  const admin = createAdminClient();
  for (let page = 1; page <= 20; page++) {
    const { data: lista } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    const id = lista?.users.find((u) => u.email?.toLowerCase() === email)?.id;
    if (id) return id;
    if (!lista || lista.users.length < 1000) break;
  }
  return null;
}

/**
 * Convida alguém para a equipe de um cliente e devolve o id do usuário.
 * O e-mail sai pelo SMTP do cliente (ou da plataforma). Sem nenhum SMTP,
 * usa o envio padrão do Supabase. Quem já tem conta no projeto (por exemplo,
 * usa outro sistema) é reaproveitado e recebe um aviso de acesso liberado.
 */
export async function convidarOuAchar(
  email: string,
  nome: string,
  entidade: { id: string; nome: string },
): Promise<{ userId: string | null; aviso?: string }> {
  const admin = createAdminClient();
  const redirectTo = await urlPublica("/auth/confirmar");

  if (!(await temSmtp(entidade.id))) {
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo, data: { nome } });
    if (data?.user) return { userId: data.user.id };
    if (error) {
      const userId = await acharUsuario(email);
      return {
        userId,
        aviso: userId
          ? `${email} já tinha conta (usada em outro sistema da Mdeploy), então não recebe convite: entra em /mcad/entrar com a mesma senha ou usa "Esqueci minha senha".`
          : undefined,
      };
    }
    return { userId: null };
  }

  const { data, error } = await admin.auth.admin.generateLink({ type: "invite", email, options: { data: { nome }, redirectTo } });
  if (data?.user && data.properties?.hashed_token) {
    const link = await urlPublica(`/auth/confirmar?token_hash=${data.properties.hashed_token}&type=invite`);
    const envio = await enviarEmail(entidade.id, { para: email, ...emailConvite(entidade.nome, nome, link) });
    return { userId: data.user.id, aviso: envio.ok ? undefined : "O acesso foi criado, mas o e-mail de convite não foi enviado. Confira a configuração de e-mail." };
  }
  if (!error) return { userId: null };

  const userId = await acharUsuario(email);
  if (userId) {
    const envio = await enviarEmail(entidade.id, { para: email, ...emailAcessoLiberado(entidade.nome, nome, await urlPublica("/entrar")) });
    return { userId, aviso: envio.ok ? undefined : "O acesso foi liberado, mas o aviso por e-mail não foi enviado." };
  }
  return { userId: null };
}
