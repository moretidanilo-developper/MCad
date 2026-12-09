import { exigirAssociado } from "@/lib/auth";
import { dataHora } from "@/lib/format";
import { FormLgpd } from "./form-lgpd";
import { caminho } from "@/lib/caminho";

export const instant = false;

const TIPOS: Record<string, string> = { copia: "Cópia dos dados", exclusao: "Exclusão", anonimizacao: "Anonimização", outro: "Outro" };
const SIT: Record<string, string> = { pendente: "Em análise", aprovada: "Atendido", rejeitada: "Recusado" };

export default async function Privacidade() {
  const { supabase, associado } = await exigirAssociado();
  const [{ data: consentimentos }, { data: pedidos }] = await Promise.all([
    supabase.from("consentimentos").select("aceito_em, termos_privacidade(versao)").eq("associado_id", associado.id).order("aceito_em", { ascending: false }),
    supabase.from("solicitacoes_titular").select("*").eq("associado_id", associado.id).order("criado_em", { ascending: false }),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Privacidade e seus dados</h1>
      <section className="cartao space-y-2 text-sm">
        <h2 className="font-semibold">Seus direitos</h2>
        <p>Pela LGPD você pode ver, corrigir e pedir cópia, anonimização ou exclusão dos seus dados. Você pode corrigir seus dados em <a className="link" href={caminho("/portal/dados")}>Meus dados</a>.</p>
        <p><a className="link" href={caminho("/portal/meus-dados")} download>Baixar meus dados (arquivo JSON)</a></p>
      </section>
      <section className="cartao">
        <h2 className="mb-3 font-semibold">Fazer um pedido ao sindicato</h2>
        <FormLgpd />
      </section>
      {!!pedidos?.length && (
        <section className="cartao">
          <h2 className="mb-2 font-semibold">Seus pedidos</h2>
          <ul className="space-y-1 text-sm">
            {pedidos.map((p) => <li key={p.id}>{TIPOS[p.tipo]} · {dataHora(p.criado_em)} · <strong>{SIT[p.status]}</strong></li>)}
          </ul>
        </section>
      )}
      <section className="cartao">
        <h2 className="mb-2 font-semibold">Termos aceitos</h2>
        <ul className="space-y-1 text-sm">
          {(consentimentos ?? []).map((c, i) => (
            <li key={i}>Versão {(c.termos_privacidade as unknown as { versao: number })?.versao} aceita em {dataHora(c.aceito_em)}</li>
          ))}
          {!consentimentos?.length && <li className="text-slate-500">Nenhum termo aceito ainda.</li>}
        </ul>
      </section>
    </div>
  );
}
