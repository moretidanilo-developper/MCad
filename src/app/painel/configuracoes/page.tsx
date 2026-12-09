import { exigirEquipe } from "@/lib/auth";
import { dataHora } from "@/lib/format";
import { Titulo } from "@/components/ui";
import { FormConfig, FormTermo } from "./cliente";

export const instant = false;

export default async function Configuracoes() {
  const { supabase, entidade } = await exigirEquipe("configuracoes.editar");
  const { data: termo } = await supabase
    .from("termos_privacidade").select("*").eq("entidade_id", entidade.id).order("versao", { ascending: false }).limit(1).maybeSingle();
  return (
    <>
      <Titulo>Configurações</Titulo>
      <section className="cartao mb-6">
        <h2 className="mb-4 font-semibold">Regras do sindicato</h2>
        <FormConfig e={entidade} />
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
