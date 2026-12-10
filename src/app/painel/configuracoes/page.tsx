import { exigirEquipe } from "@/lib/auth";
import { dataHora } from "@/lib/format";
import { Titulo } from "@/components/ui";
import { FormConfig, FormTermo } from "./cliente";
import { FormAparencia } from "./aparencia-form";
import { aparenciaDe } from "@/lib/aparencia";
import { BotaoRemoverMensageria, FormMensageria, FormTesteMensageria, type ConfigMensageriaTela } from "./mensageria-form";
import { PROVEDORES } from "@/lib/mensageria/provedores";
import { BotaoRemoverEmail, FormEmail, FormTesteEmail, type ConfigEmailTela } from "./email-form";


export default async function Configuracoes() {
  const { supabase, entidade, userId } = await exigirEquipe("configuracoes.editar");
  const { data: cfg } = await supabase.from("config_email").select("*").eq("entidade_id", entidade.id).maybeSingle();
  const { data: eu } = await supabase.from("membros_equipe").select("email").eq("user_id", userId).eq("entidade_id", entidade.id).maybeSingle();
  const { data: msg } = await supabase.from("config_mensageria").select("*").eq("entidade_id", entidade.id).maybeSingle();
  const mensageria: ConfigMensageriaTela | null = msg ? { ...msg, tem_token: !!msg.token_secret_id } : null;
  const nomeProvedor = PROVEDORES.find((p) => p.id === mensageria?.provedor)?.nome;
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
        <h2 className="mb-1 font-semibold">Aparência</h2>
        <p className="mb-4 text-sm text-slate-600">Cores, tema e logo usados no painel, no portal do associado e na carteirinha.</p>
        <FormAparencia atual={aparenciaDe(entidade)} nome={entidade.sigla ?? entidade.nome} />
      </section>
      <section className="cartao mb-6">
        <h2 className="mb-1 font-semibold">E-mail de envio (SMTP)</h2>
        <p className="mb-4 text-sm text-slate-600">
          Os e-mails do sistema (código de acesso do associado, recuperação de senha da equipe) saem por este servidor, com o nome e o endereço do sindicato.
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
      <section className="cartao mb-6">
        <h2 className="mb-1 font-semibold">Confirmação do celular (WhatsApp ou SMS)</h2>
        <p className="mb-4 text-sm text-slate-600">
          O associado recebe um código no celular e digita no portal para confirmar o número. O sindicato escolhe o canal e usa a própria conta no provedor.
          {mensageria && mensageria.canal !== "desligado"
            ? ` Ativo por ${mensageria.canal === "whatsapp" ? "WhatsApp" : "SMS"} (${nomeProvedor}).${mensageria.testado_em ? ` Último teste com sucesso em ${dataHora(mensageria.testado_em)}.` : " Ainda não testado."}`
            : " Hoje está desligado."}
        </p>
        <FormMensageria c={mensageria} />
        {mensageria && (
          <div className="mt-6 space-y-4 border-t border-slate-200 pt-4">
            {mensageria.canal !== "desligado" && <FormTesteMensageria />}
            <BotaoRemoverMensageria />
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
