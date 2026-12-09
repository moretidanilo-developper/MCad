"use client";
import { useFormulario } from "@/lib/use-formulario";
import { publicarTermo, salvarConfiguracoes } from "./actions";
import { Campo } from "@/components/ui";
import { ResultadoForm } from "@/components/resultado-form";
import type { Entidade } from "@/lib/tipos";

export function FormConfig({ e }: { e: Entidade & { nome: string } }) {
  const [estado, acao, pendente] = useFormulario(salvarConfiguracoes, undefined);
  return (
    <form onSubmit={acao} className="grid gap-4 sm:grid-cols-6">
      <Campo rotulo="Nome do sindicato" className="sm:col-span-4"><input name="nome" defaultValue={e.nome} className="campo" /></Campo>
      <Campo rotulo="Sigla" className="sm:col-span-2"><input name="sigla" defaultValue={e.sigla ?? ""} className="campo" /></Campo>
      <Campo rotulo="Mensalidade padrão (R$)" className="sm:col-span-2">
        <input name="valor_mensalidade_padrao" defaultValue={String(e.valor_mensalidade_padrao).replace(".", ",")} inputMode="decimal" className="campo" />
      </Campo>
      <Campo rotulo="Dia de vencimento" className="sm:col-span-2"><input name="dia_vencimento" type="number" min={1} max={28} defaultValue={e.dia_vencimento} className="campo" /></Campo>
      <Campo rotulo="Meses para inadimplência" className="sm:col-span-2"><input name="meses_para_inadimplencia" type="number" min={1} defaultValue={e.meses_para_inadimplencia} className="campo" /></Campo>
      <Campo rotulo="Validade da carteirinha (meses)" className="sm:col-span-2"><input name="validade_carteirinha_meses" type="number" min={1} defaultValue={e.validade_carteirinha_meses} className="campo" /></Campo>
      <div className="sm:col-span-6 space-y-2">
        <ResultadoForm estado={estado} />
        <button className="btn-primario" disabled={pendente}>Salvar configurações</button>
      </div>
    </form>
  );
}

export function FormTermo({ atual }: { atual?: string }) {
  const [estado, acao, pendente] = useFormulario(publicarTermo, undefined);
  return (
    <form onSubmit={acao} className="space-y-3">
      <textarea name="texto" rows={10} defaultValue={atual} className="campo font-mono text-xs" aria-label="Texto do termo de privacidade" />
      <ResultadoForm estado={estado} />
      <button className="btn-primario" disabled={pendente}>Publicar nova versão</button>
    </form>
  );
}
