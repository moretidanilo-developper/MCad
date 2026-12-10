import Link from "next/link";
import { exigirEquipe } from "@/lib/auth";
import { caminho } from "@/lib/caminho";
import { Titulo } from "@/components/ui";
import { FormImportar } from "./form-importar";


export default async function Importar() {
  const { pode } = await exigirEquipe("associados.importar");
  return (
    <>
      <Titulo acoes={<Link href="/painel/associados" className="btn-secundario">Voltar</Link>}>Carga e atualização por planilha</Titulo>
      <section className="cartao mb-4 space-y-3">
        <h2 className="font-semibold">1. Baixe a planilha modelo e preencha</h2>
        <p className="text-sm text-slate-700">
          A planilha modelo já vem com as colunas certas na aba <strong>Associados</strong> e explica cada uma na aba <strong>Instruções</strong>.
          Preencha uma pessoa por linha, a partir da linha 2, sem mudar os títulos. Obrigatórios: <strong>CPF</strong> e, para quem ainda não está
          cadastrado, <strong>Nome completo</strong>. Datas no formato dd/mm/aaaa.
        </p>
        <a className="btn-primario inline-flex" href={caminho("/painel/associados/importar/modelo")} download>Baixar planilha modelo (.xlsx)</a>
        <p className="text-xs text-slate-500">
          Para atualizar a base inteira, você também pode usar Exportar planilha na lista de associados, corrigir no Excel e enviar de volta.
        </p>
      </section>
      <h2 className="mb-2 font-semibold">2. Envie a planilha preenchida</h2>
      <p className="mb-3 text-sm text-slate-700">
        CPF novo vira um novo associado. CPF já cadastrado tem os dados atualizados, exceto CPF, RG, matrícula e os códigos do sistema. Ao final você vê as linhas com problema para corrigir e enviar de novo.
      </p>
      <FormImportar podeAtualizar={pode("associados.editar")} />
    </>
  );
}
