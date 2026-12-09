"use client";
import { useFormulario } from "@/lib/use-formulario";
import { useState } from "react";
import { salvarAssociado } from "./actions";
import { Campo } from "@/components/ui";
import { ResultadoForm } from "@/components/resultado-form";
import { formatarCpf } from "@/lib/cpf";
import type { Associado, Empresa } from "@/lib/tipos";
import { cep as fmtCep, telefone as fmtTel } from "@/lib/format";

const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");

export function CamposEndereco({ a }: { a?: Partial<Associado> }) {
  const [end, setEnd] = useState({
    logradouro: a?.logradouro ?? "",
    bairro: a?.bairro ?? "",
    cidade: a?.cidade ?? "",
    uf: a?.uf ?? "",
  });
  const [buscando, setBuscando] = useState(false);

  async function buscarCep(valor: string) {
    const cep = valor.replace(/\D/g, "");
    if (cep.length !== 8) return;
    setBuscando(true);
    try {
      const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const j = await r.json();
      if (!j.erro) setEnd({ logradouro: j.logradouro, bairro: j.bairro, cidade: j.localidade, uf: j.uf });
    } catch {
      /* segue com preenchimento manual */
    } finally {
      setBuscando(false);
    }
  }

  return (
    <div className="grid gap-4 sm:grid-cols-6">
      <Campo rotulo="CEP" className="sm:col-span-2" ajuda={buscando ? "Buscando endereço…" : "Preenche o endereço automaticamente."}>
        <input name="cep" defaultValue={fmtCep(a?.cep)} inputMode="numeric" maxLength={9} className="campo" onBlur={(e) => buscarCep(e.target.value)} />
      </Campo>
      <Campo rotulo="Logradouro" className="sm:col-span-4">
        <input name="logradouro" value={end.logradouro} onChange={(e) => setEnd({ ...end, logradouro: e.target.value })} className="campo" />
      </Campo>
      <Campo rotulo="Número" className="sm:col-span-1">
        <input name="numero_endereco" defaultValue={a?.numero_endereco ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Complemento" className="sm:col-span-2">
        <input name="complemento" defaultValue={a?.complemento ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Bairro" className="sm:col-span-3">
        <input name="bairro" value={end.bairro} onChange={(e) => setEnd({ ...end, bairro: e.target.value })} className="campo" />
      </Campo>
      <Campo rotulo="Cidade" className="sm:col-span-4">
        <input name="cidade" value={end.cidade} onChange={(e) => setEnd({ ...end, cidade: e.target.value })} className="campo" />
      </Campo>
      <Campo rotulo="UF" className="sm:col-span-2">
        <select name="uf" value={end.uf} onChange={(e) => setEnd({ ...end, uf: e.target.value })} className="campo">
          <option value="">—</option>
          {UFS.map((u) => <option key={u}>{u}</option>)}
        </select>
      </Campo>
    </div>
  );
}

export function FormAssociado({
  associado: a,
  empresas,
  somenteLeitura = false,
  valorPadrao,
}: {
  associado?: Associado;
  empresas: Empresa[];
  somenteLeitura?: boolean;
  valorPadrao: number;
}) {
  const [estado, acao, pendente] = useFormulario(salvarAssociado, undefined);
  const [semEmpresa, setSemEmpresa] = useState(!a?.empresa_id && empresas.length === 0);

  return (
    <form onSubmit={acao} className="space-y-6">
      {a && <input type="hidden" name="id" value={a.id} />}
      <fieldset disabled={somenteLeitura || pendente} className="space-y-6">
        <section className="cartao">
          <h2 className="mb-4 font-semibold">Dados pessoais</h2>
          <div className="grid gap-4 sm:grid-cols-6">
            <Campo rotulo="Nome completo *" className="sm:col-span-4">
              <input name="nome" defaultValue={a?.nome} required minLength={3} className="campo" />
            </Campo>
            <Campo rotulo="CPF *" className="sm:col-span-2">
              <input name="cpf" defaultValue={a ? formatarCpf(a.cpf) : ""} required inputMode="numeric" maxLength={14} className="campo" />
            </Campo>
            <Campo rotulo="RG" className="sm:col-span-2">
              <input name="rg" defaultValue={a?.rg ?? ""} className="campo" />
            </Campo>
            <Campo rotulo="Data de nascimento" className="sm:col-span-2">
              <input name="data_nascimento" type="date" defaultValue={a?.data_nascimento ?? ""} className="campo" />
            </Campo>
            <div className="sm:col-span-2" />
            <Campo rotulo="E-mail" className="sm:col-span-3" ajuda="Usado para o associado entrar no portal.">
              <input name="email" type="email" defaultValue={a?.email ?? ""} className="campo" />
            </Campo>
            <Campo rotulo="Celular" className="sm:col-span-3">
              <input name="telefone" type="tel" defaultValue={fmtTel(a?.telefone)} className="campo" />
            </Campo>
          </div>
        </section>

        <section className="cartao">
          <h2 className="mb-4 font-semibold">Endereço</h2>
          <CamposEndereco a={a} />
        </section>

        <section className="cartao">
          <h2 className="mb-4 font-semibold">Dados profissionais</h2>
          <div className="grid gap-4 sm:grid-cols-6">
            <Campo rotulo="Empresa" className="sm:col-span-4">
              {semEmpresa ? (
                <input name="empresa_nova" placeholder="Nome da empresa" className="campo" />
              ) : (
                <select name="empresa_id" defaultValue={a?.empresa_id ?? ""} className="campo">
                  <option value="">—</option>
                  {empresas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
                </select>
              )}
            </Campo>
            <div className="flex items-end sm:col-span-2">
              <button type="button" className="link text-sm" onClick={() => setSemEmpresa(!semEmpresa)}>
                {semEmpresa ? "Escolher da lista" : "Empresa não está na lista"}
              </button>
            </div>
            <Campo rotulo="Cargo" className="sm:col-span-2">
              <input name="cargo" defaultValue={a?.cargo ?? ""} className="campo" />
            </Campo>
            <Campo rotulo="Matrícula" className="sm:col-span-2">
              <input name="matricula" defaultValue={a?.matricula ?? ""} className="campo" />
            </Campo>
            <Campo rotulo="Data de admissão" className="sm:col-span-2">
              <input name="data_admissao" type="date" defaultValue={a?.data_admissao ?? ""} className="campo" />
            </Campo>
            <Campo rotulo="Base territorial" className="sm:col-span-6">
              <input name="base_territorial" defaultValue={a?.base_territorial ?? ""} className="campo" />
            </Campo>
          </div>
        </section>

        <section className="cartao">
          <h2 className="mb-4 font-semibold">Mensalidade</h2>
          <div className="grid gap-4 sm:grid-cols-6">
            <Campo rotulo="Valor específico (R$)" className="sm:col-span-2" ajuda={`Deixe vazio para usar o padrão (R$ ${valorPadrao.toFixed(2).replace(".", ",")}).`}>
              <input name="valor_mensalidade" inputMode="decimal" defaultValue={a?.valor_mensalidade ?? ""} className="campo" />
            </Campo>
            <label className="flex items-center gap-2 text-sm sm:col-span-4 sm:mt-6">
              <input type="checkbox" name="isento" defaultChecked={a?.isento} /> Isento de mensalidade
            </label>
          </div>
        </section>
      </fieldset>

      <ResultadoForm estado={estado} />
      {!somenteLeitura && (
        <button className="btn-primario" disabled={pendente}>
          {pendente ? "Salvando…" : a ? "Salvar alterações" : "Cadastrar associado"}
        </button>
      )}
    </form>
  );
}
