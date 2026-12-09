"use client";
import { useFormulario } from "@/lib/use-formulario";
import { atualizarMeusDados } from "../../actions";
import { CamposEndereco } from "@/app/painel/associados/form-associado";
import { Campo } from "@/components/ui";
import { ResultadoForm } from "@/components/resultado-form";
import type { Associado } from "@/lib/tipos";
import { telefone as fmtTel } from "@/lib/format";

export function FormDados({ a, empresa }: { a: Associado; empresa: string | null }) {
  const [estado, acao, pendente] = useFormulario(atualizarMeusDados, undefined);
  return (
    <form onSubmit={acao} className="space-y-5">
      <section className="cartao space-y-4">
        <h2 className="font-semibold">Contato</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="E-mail" ajuda="Usado para entrar no portal.">
            <input name="email" type="email" defaultValue={a.email ?? ""} required className="campo" />
          </Campo>
          <Campo rotulo="Celular (com DDD)">
            <input name="telefone" type="tel" defaultValue={fmtTel(a.telefone)} className="campo" />
          </Campo>
        </div>
      </section>
      <section className="cartao">
        <h2 className="mb-4 font-semibold">Endereço</h2>
        <CamposEndereco a={a} />
      </section>
      <section className="cartao space-y-4">
        <div>
          <h2 className="font-semibold">Dados pessoais e profissionais</h2>
          <p className="text-sm text-slate-600">Mudanças aqui são conferidas pela secretaria antes de valer.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Nome completo" className="sm:col-span-2"><input name="nome" defaultValue={a.nome} className="campo" /></Campo>
          <Campo rotulo="Data de nascimento"><input name="data_nascimento" type="date" defaultValue={a.data_nascimento ?? ""} className="campo" /></Campo>
          <Campo rotulo="RG"><input name="rg" defaultValue={a.rg ?? ""} className="campo" /></Campo>
          <Campo rotulo="Empresa onde trabalha"><input name="empresa_nome" defaultValue={empresa ?? ""} className="campo" /></Campo>
          <Campo rotulo="Cargo"><input name="cargo" defaultValue={a.cargo ?? ""} className="campo" /></Campo>
          <Campo rotulo="Matrícula"><input name="matricula" defaultValue={a.matricula ?? ""} className="campo" /></Campo>
          <Campo rotulo="Data de admissão"><input name="data_admissao" type="date" defaultValue={a.data_admissao ?? ""} className="campo" /></Campo>
        </div>
      </section>
      <ResultadoForm estado={estado} />
      <button className="btn-primario w-full sm:w-auto" disabled={pendente}>{pendente ? "Salvando…" : "Salvar meus dados"}</button>
    </form>
  );
}
