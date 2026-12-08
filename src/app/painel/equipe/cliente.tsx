"use client";
import { useActionState } from "react";
import { convidarMembro, publicarTermo, salvarConfiguracoes } from "./actions";
import { Campo } from "@/components/ui";
import { ResultadoForm } from "@/components/resultado-form";
import { ROTULO_PAPEL, type Entidade, type Papel } from "@/lib/tipos";

export function FormConvite() {
  const [estado, acao, pendente] = useActionState(convidarMembro, undefined);
  return (
    <form action={acao} className="grid gap-3 sm:grid-cols-4">
      <input name="nome" placeholder="Nome" required className="campo" aria-label="Nome" />
      <input name="email" type="email" placeholder="E-mail" required className="campo" aria-label="E-mail" />
      <select name="papel" className="campo" aria-label="Perfil">
        {(Object.keys(ROTULO_PAPEL) as Papel[]).map((p) => <option key={p} value={p}>{ROTULO_PAPEL[p]}</option>)}
      </select>
      <button className="btn-primario" disabled={pendente}>{pendente ? "Enviando…" : "Convidar"}</button>
      <div className="sm:col-span-4"><ResultadoForm estado={estado} /></div>
    </form>
  );
}

export function FormConfig({ e }: { e: Entidade & { nome: string } }) {
  const [estado, acao, pendente] = useActionState(salvarConfiguracoes, undefined);
  return (
    <form action={acao} className="grid gap-4 sm:grid-cols-6">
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
  const [estado, acao, pendente] = useActionState(publicarTermo, undefined);
  return (
    <form action={acao} className="space-y-3">
      <textarea name="texto" rows={10} defaultValue={atual} className="campo font-mono text-xs" aria-label="Texto do termo de privacidade" />
      <ResultadoForm estado={estado} />
      <button className="btn-primario" disabled={pendente}>Publicar nova versão</button>
    </form>
  );
}
