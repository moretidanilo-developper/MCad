import { exigirEquipe } from "@/lib/auth";
import { Titulo } from "@/components/ui";
import { FormAssociado } from "../form-associado";
import type { Empresa } from "@/lib/tipos";

export const instant = false;

export default async function NovoAssociado() {
  const { supabase, entidade } = await exigirEquipe(["admin", "secretaria"]);
  const { data: empresas } = await supabase.from("empresas").select("id, nome, cnpj").eq("entidade_id", entidade.id).order("nome");
  return (
    <>
      <Titulo>Novo associado</Titulo>
      <FormAssociado empresas={(empresas ?? []) as Empresa[]} valorPadrao={Number(entidade.valor_mensalidade_padrao)} />
    </>
  );
}
