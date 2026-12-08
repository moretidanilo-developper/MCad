import Link from "next/link";
import { exigirEquipe } from "@/lib/auth";
import { Titulo } from "@/components/ui";
import { FormImportar } from "./form-importar";

export const instant = false;

export default async function Importar() {
  await exigirEquipe(["admin", "secretaria"]);
  return (
    <>
      <Titulo acoes={<Link href="/painel/associados" className="btn-secundario">Voltar</Link>}>Importar planilha</Titulo>
      <div className="mb-6 space-y-2 text-sm text-slate-700">
        <p>No Excel, use <strong>Arquivo → Salvar como → CSV</strong>. A primeira linha deve ter os nomes das colunas.</p>
        <p>
          Obrigatórias: <strong>Nome</strong> e <strong>CPF</strong>. Opcionais: RG, Data de nascimento, E-mail, Celular, CEP, Endereço,
          Número, Complemento, Bairro, Cidade, UF, Empresa, Cargo, Matrícula, Data de admissão, Base territorial, Situação
          (ativo, inadimplente, desfiliado, aposentado) e Data de filiação. Datas no formato dd/mm/aaaa.
        </p>
        <p>CPFs já cadastrados são ignorados. Ao final você vê a lista das linhas com problema para corrigir e importar de novo.</p>
      </div>
      <FormImportar />
    </>
  );
}
