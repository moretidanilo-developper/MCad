import Link from "next/link";
import { exigirEquipe } from "@/lib/auth";
import { caminho } from "@/lib/caminho";
import { Titulo } from "@/components/ui";
import { FormImportar } from "./form-importar";

export const instant = false;

export default async function Importar() {
  const { pode } = await exigirEquipe("associados.importar");
  return (
    <>
      <Titulo acoes={<Link href="/painel/associados" className="btn-secundario">Voltar</Link>}>Carga e atualização por planilha</Titulo>
      <div className="mb-6 space-y-2 text-sm text-slate-700">
        <p>
          Envie uma planilha do Excel (<strong>.xlsx</strong>) ou <strong>.csv</strong>. A primeira linha deve ter os nomes das colunas.{" "}
          <a className="link" href={caminho("/painel/associados/importar/modelo")}>Baixar planilha modelo</a>.
          Para atualizar a base inteira, você também pode exportar a lista de associados, corrigir no Excel e enviar de volta.
        </p>
        <p>
          Obrigatória: <strong>CPF</strong> (e <strong>Nome</strong> para novos associados). Opcionais: RG, Data de nascimento, E-mail, Celular, CEP,
          Endereço, Número, Complemento, Bairro, Cidade, UF, Empresa, Cargo, Matrícula, Data de admissão, Base territorial, Situação
          (ativo, inadimplente, desfiliado, aposentado), Data de filiação, Mensalidade (R$) e Isento (sim/não). Datas no formato dd/mm/aaaa.
        </p>
        <p>CPF novo vira um novo associado. CPF já cadastrado tem os dados atualizados, exceto CPF, RG, matrícula e os códigos do sistema. Ao final você vê as linhas com problema para corrigir e enviar de novo.</p>
      </div>
      <FormImportar podeAtualizar={pode("associados.editar")} />
    </>
  );
}
