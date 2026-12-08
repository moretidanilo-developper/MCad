import { exigirAssociado } from "@/lib/auth";
import { formatarCpf } from "@/lib/cpf";
import { dataHora } from "@/lib/format";
import { Aviso } from "@/components/ui";
import { FormDados } from "./form-dados";

export const instant = false;

export default async function MeusDados() {
  const { supabase, associado } = await exigirAssociado();
  const [{ data: empresa }, { data: pendentes }] = await Promise.all([
    associado.empresa_id ? supabase.from("empresas").select("nome").eq("id", associado.empresa_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("solicitacoes_alteracao").select("id, criado_em").eq("associado_id", associado.id).eq("status", "pendente"),
  ]);
  return (
    <div className="space-y-4">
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
