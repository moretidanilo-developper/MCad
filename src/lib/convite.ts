import "server-only";
import { MODO_DEMO } from "@/lib/demo/modo";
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

/** Senha provisória legível (sem 0/O, 1/l/I), ex.: Kp7r-x3Mw-9tQe. */
export function gerarSenhaProvisoria() {
  const letras = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const b = crypto.getRandomValues(new Uint8Array(12));
  const s = Array.from(b, (x) => letras[x % letras.length]).join("");
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}

/**
 * Cria o acesso com senha provisória (troca obrigatória no 1º acesso) e devolve a senha
 * para quem cadastrou repassar à pessoa. O login é compartilhado com outros sistemas da
 * Mdeploy: quem já tem conta é reaproveitado SEM mudar a senha dele.
 */
export async function criarAcessoComSenha(email: string, nome: string): Promise<{ userId: string | null; senha?: string; aviso?: string }> {
  const senha = gerarSenhaProvisoria();
  if (MODO_DEMO) return { userId: crypto.randomUUID(), senha };
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email, password: senha, email_confirm: true,
    user_metadata: { nome },
    app_metadata: { mcad_trocar_senha: true, mcad_conta: true },
  });
  if (data?.user) return { userId: data.user.id, senha };
  const userId = error ? await acharUsuario(email) : null;
  if (userId) {
    return {
      userId,
      aviso: `${email} já tem conta em outro sistema da Mdeploy, então não foi criada senha provisória: a pessoa entra em /mcad/entrar com a senha que já usa (ou "Esqueci minha senha").`,
    };
  }
  return { userId: null };
}

/** Gera nova senha provisória para quem foi criado pelo Mcad (contas de outros sistemas não são alteradas). */
export async function redefinirSenhaProvisoria(userId: string): Promise<{ senha?: string; erro?: string }> {
  const senha = gerarSenhaProvisoria();
  if (MODO_DEMO) return { senha };
  const admin = createAdminClient();
  const { data } = await admin.auth.admin.getUserById(userId);
  if (!data?.user) return { erro: "Usuário não encontrado." };
  if (!data.user.app_metadata?.mcad_conta) {
    return { erro: "Esta pessoa usa uma conta de outro sistema da Mdeploy. Peça para ela usar \"Esqueci minha senha\" na tela de entrada." };
  }
  const { error } = await admin.auth.admin.updateUserById(userId, {
    password: senha,
    app_metadata: { ...data.user.app_metadata, mcad_trocar_senha: true },
  });
  return error ? { erro: "Não foi possível gerar a nova senha." } : { senha };
}
