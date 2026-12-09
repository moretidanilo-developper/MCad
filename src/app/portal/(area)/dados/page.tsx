import { exigirAssociado } from "@/lib/auth";
import { formatarCpf } from "@/lib/cpf";
import { dataHora } from "@/lib/format";
import { Aviso } from "@/components/ui";
import { FormDados } from "./form-dados";
import { campanhaPendente } from "@/lib/recadastramento";
import { confirmarDados } from "../../actions";
import { data as fmtData } from "@/lib/format";

export const instant = false;

export default async function MeusDados() {
  const { supabase, associado } = await exigirAssociado();
  const [{ data: empresa }, { data: pendentes }] = await Promise.all([
    associado.empresa_id ? supabase.from("empresas").select("nome").eq("id", associado.empresa_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("solicitacoes_alteracao").select("id, criado_em").eq("associado_id", associado.id).eq("status", "pendente"),
  ]);
  const campanha = await campanhaPendente(supabase, associado.id);
  return (
    <div className="space-y-4">
      {campanha && (
        <div className="rounded-lg border-2 border-marca-600 bg-white p-4">
          <p className="font-semibold">{campanha.titulo}</p>
          <p className="mb-3 text-sm text-slate-600">
            Confira seus dados abaixo{campanha.prazo ? ` até ${fmtData(campanha.prazo)}` : ""}. Se algo mudou, corrija e salve. Se está tudo certo, confirme:
          </p>
          <form action={confirmarDados}><button className="btn-primario">Meus dados estão corretos</button></form>
        </div>
      )}
      <div>
        <h1 className="text-xl font-semibold">Meus dados</h1>
        <p className="text-sm text-slate-600">CPF {formatarCpf(associado.cpf)} · associado nº {associado.numero}</p>
      </div>
      {!!pendentes?.length && (
        <Aviso>Você tem {pendentes.length} atualização(ões) em análise pela secretaria, enviada(s) em {dataHora(pendentes[0].criado_em)}.</Aviso>
      )}
      <FormDados a={associado} empresa={empresa?.nome ?? null} />
    </div>
  );
}
