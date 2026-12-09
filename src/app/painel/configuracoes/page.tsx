import { exigirEquipe } from "@/lib/auth";
import { dataHora } from "@/lib/format";
import { Titulo } from "@/components/ui";
import { FormConfig, FormTermo } from "./cliente";
import { BotaoRemoverEmail, FormEmail, FormTesteEmail, type ConfigEmailTela } from "./email-form";

export const instant = false;

export default async function Configuracoes() {
  const { supabase, entidade, userId } = await exigirEquipe("configuracoes.editar");
  const { data: cfg } = await supabase.from("config_email").select("*").eq("entidade_id", entidade.id).maybeSingle();
  const { data: eu } = await supabase.from("membros_equipe").select("email").eq("user_id", userId).eq("entidade_id", entidade.id).maybeSingle();
  const email: ConfigEmailTela | null = cfg ? { ...cfg, tem_senha: !!cfg.senha_secret_id } : null;
  const { data: termo } = await supabase
    .from("termos_privacidade").select("*").eq("entidade_id", entidade.id).order("versao", { ascending: false }).limit(1).maybeSingle();
  return (
    <>
      <Titulo>Configurações</Titulo>
      <section className="cartao mb-6">
        <h2 className="mb-4 font-semibold">Regras do sindicato</h2>
        <FormConfig e={entidade} />
      </section>
      <section className="cartao mb-6">
        <h2 className="mb-1 font-semibold">E-mail de envio (SMTP)</h2>
        <p className="mb-4 text-sm text-slate-600">
          Os e-mails do sistema (código de acesso do associado, convites da equipe) saem por este servidor, com o nome e o endereço do sindicato.
          {email ? (email.testado_em ? ` Último teste com sucesso em ${dataHora(email.testado_em)}.` : " Ainda não testado.") : " Enquanto não for configurado, o Mcad usa o envio padrão, com limite baixo de mensagens por hora."}
        </p>
        <FormEmail c={email} />
        {email && (
          <div className="mt-6 space-y-4 border-t border-slate-200 pt-4">
            <FormTesteEmail sugestao={eu?.email ?? undefined} />
            <BotaoRemoverEmail />
          </div>
        )}
      </section>
      <section className="cartao">
        <h2 className="mb-1 font-semibold">Termo de privacidade (LGPD)</h2>
        <p className="mb-4 text-sm text-slate-600">
          {termo ? `Versão ${termo.versao} publicada em ${dataHora(termo.publicado_em)}.` : "Nenhum termo publicado ainda."} Cada nova
          versão é mostrada ao associado no próximo acesso ao portal, e o aceite fica registrado.
        </p>
        <FormTermo atual={termo?.texto} />
      </section>
    </>
  );
}
