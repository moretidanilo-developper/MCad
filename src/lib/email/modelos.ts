/** Textos dos e-mails do sistema (texto simples + HTML básico). */
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function html(titulo: string, corpo: string) {
  return `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#0f172a;max-width:520px;margin:auto;padding:24px">
<h2 style="margin:0 0 16px">${esc(titulo)}</h2>${corpo}
<p style="color:#64748b;font-size:12px;margin-top:32px">Mensagem automática do Mcad. Não responda.</p></body></html>`;
}

export function emailCodigo(entidade: string, codigo: string) {
  return {
    assunto: `${codigo} é o seu código de acesso (${entidade})`,
    texto: `Seu código de acesso ao portal do associado de ${entidade} é ${codigo}.\n\nEle vale por poucos minutos. Se não foi você que pediu, ignore este e-mail.`,
    html: html("Código de acesso", `<p>Use o código abaixo para entrar no portal do associado de <b>${esc(entidade)}</b>:</p>
<p style="font-size:32px;letter-spacing:6px;font-weight:bold;margin:24px 0">${esc(codigo)}</p>
<p>Ele vale por poucos minutos. Se não foi você que pediu, ignore este e-mail.</p>`),
  };
}

export function emailConvite(entidade: string, nome: string, link: string) {
  return {
    assunto: `Convite para acessar o Mcad (${entidade})`,
    texto: `Olá, ${nome}.\n\nVocê foi convidado para a equipe de ${entidade} no Mcad. Para criar sua senha, abra:\n${link}\n\nDepois de definir a senha, você vai configurar o aplicativo autenticador (2FA).`,
    html: html("Convite para o Mcad", `<p>Olá, ${esc(nome)}.</p><p>Você foi convidado para a equipe de <b>${esc(entidade)}</b> no Mcad.</p>
<p><a href="${esc(link)}" style="display:inline-block;background:#1d4ed8;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none">Criar minha senha</a></p>
<p>Depois de definir a senha, você vai configurar o aplicativo autenticador (2FA).</p>`),
  };
}

export function emailAcessoLiberado(entidade: string, nome: string, link: string) {
  return {
    assunto: `Seu acesso ao Mcad (${entidade}) foi liberado`,
    texto: `Olá, ${nome}.\n\nVocê agora faz parte da equipe de ${entidade} no Mcad. Entre com o seu e-mail e senha de sempre em:\n${link}`,
    html: html("Acesso liberado", `<p>Olá, ${esc(nome)}.</p><p>Você agora faz parte da equipe de <b>${esc(entidade)}</b> no Mcad. Entre com o seu e-mail e senha de sempre.</p>
<p><a href="${esc(link)}">${esc(link)}</a></p>`),
  };
}

export function emailTeste(entidade: string) {
  return {
    assunto: `Teste de e-mail do Mcad (${entidade})`,
    texto: "Se você recebeu esta mensagem, o e-mail do Mcad está configurado corretamente.",
    html: html("Tudo certo!", "<p>Se você recebeu esta mensagem, o e-mail do Mcad está configurado corretamente.</p>"),
  };
}

export function emailRecadastramento(p: { entidade: string; nome: string; titulo: string; mensagem: string | null; prazo: string | null; link: string }) {
  const primeiro = p.nome.split(" ")[0];
  const prazo = p.prazo ? ` até ${p.prazo}` : "";
  const msg = p.mensagem ?? `O ${p.entidade} está atualizando o cadastro dos associados. Confira seus dados e corrija o que estiver desatualizado${prazo}.`;
  return {
    assunto: `${p.titulo} (${p.entidade})`,
    texto: `Olá, ${primeiro}.\n\n${msg}\n\nAcesse o portal do associado com o seu CPF. Você vai receber um código por e-mail para entrar:\n${p.link}\n\nLeva menos de 2 minutos.`,
    html: html(p.titulo, `<p>Olá, ${esc(primeiro)}.</p><p>${esc(msg).replace(/\n/g, "<br>")}</p>
<p><a href="${esc(p.link)}" style="display:inline-block;background:#1d4ed8;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none">Atualizar meus dados</a></p>
<p>Entre com o seu CPF. Você vai receber um código por e-mail para acessar. Leva menos de 2 minutos.</p>`),
  };
}

export function emailRecuperarSenha(link: string) {
  return {
    assunto: "Redefinir sua senha do Mcad",
    texto: `Recebemos um pedido para redefinir sua senha do Mcad. Para criar uma nova senha, abra:\n${link}\n\nSe não foi você, ignore este e-mail. Sua senha atual continua valendo.`,
    html: html("Redefinir senha", `<p>Recebemos um pedido para redefinir sua senha do Mcad.</p>
<p><a href="${esc(link)}" style="display:inline-block;background:#1d4ed8;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none">Criar nova senha</a></p>
<p>Se não foi você, ignore este e-mail. Sua senha atual continua valendo.</p>`),
  };
}
