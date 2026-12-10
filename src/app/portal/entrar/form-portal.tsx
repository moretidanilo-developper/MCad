"use client";
import { useActionState } from "react";
import { entrarComNascimento, enviarCodigo, verificarCodigo, type EstadoPortal } from "./actions";
import { Aviso, Campo } from "@/components/ui";
import { caminho } from "@/lib/caminho";

function mascaraCpf(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  return d
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

function mascaraData(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 8);
  return d.replace(/(\d{2})(\d)/, "$1/$2").replace(/(\d{2})\/(\d{2})(\d)/, "$1/$2/$3");
}

function FormNascimento({ cpf, entidade }: { cpf?: string; entidade?: string }) {
  const [estado, acao, pendente] = useActionState(entrarComNascimento, { etapa: "nascimento", cpf, entidade } as EstadoPortal);
  return (
    <form action={acao} className="space-y-4">
      {entidade && <input type="hidden" name="entidade" value={entidade} />}
      <Campo rotulo="CPF">
        <input
          name="cpf"
          inputMode="numeric"
          autoComplete="off"
          placeholder="000.000.000-00"
          required
          defaultValue={cpf ? mascaraCpf(cpf) : undefined}
          className="campo"
          onChange={(e) => (e.target.value = mascaraCpf(e.target.value))}
        />
      </Campo>
      <Campo rotulo="Data de nascimento">
        <input
          name="nascimento"
          inputMode="numeric"
          autoComplete="bday"
          placeholder="dd/mm/aaaa"
          required
          autoFocus={!!cpf}
          className="campo"
          onChange={(e) => (e.target.value = mascaraData(e.target.value))}
        />
      </Campo>
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <button className="btn-primario w-full" disabled={pendente}>{pendente ? "Entrando…" : "Entrar"}</button>
    </form>
  );
}

export function FormPortal({ entidade, modo = "codigo" }: { entidade?: string; modo?: "codigo" | "nascimento" }) {
  const [estado, acaoCpf, pendenteCpf] = useActionState(enviarCodigo, { etapa: "cpf", entidade } as EstadoPortal);
  const [estadoCodigo, acaoCodigo, pendenteCodigo] = useActionState(verificarCodigo, undefined);

  if (modo === "nascimento" || estado.etapa === "nascimento") return <FormNascimento cpf={estado.cpf} entidade={entidade} />;

  if (estado.etapa === "cpf") {
    return (
      <form action={acaoCpf} className="space-y-4">
        {entidade && <input type="hidden" name="entidade" value={entidade} />}
        <Campo rotulo="CPF">
          <input
            name="cpf"
            inputMode="numeric"
            autoComplete="off"
            placeholder="000.000.000-00"
            required
            className="campo"
            onChange={(e) => (e.target.value = mascaraCpf(e.target.value))}
          />
        </Campo>
        {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
        <button className="btn-primario w-full" disabled={pendenteCpf}>
          {pendenteCpf ? "Aguarde…" : "Continuar"}
        </button>
      </form>
    );
  }

  const erro = estadoCodigo?.erro;
  return (
    <form action={acaoCodigo} className="space-y-4">
      <input type="hidden" name="cpf" value={estado.cpf} />
      <Aviso>
        Se o CPF estiver cadastrado, enviamos um código para <strong>{estado.destino}</strong>. Ele vale por alguns minutos.
      </Aviso>
      <Campo rotulo="Código recebido">
        <input
          name="codigo"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={8}
          required
          className="campo text-center text-lg tracking-widest"
        />
      </Campo>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <button className="btn-primario w-full" disabled={pendenteCodigo}>
        {pendenteCodigo ? "Verificando…" : "Entrar"}
      </button>
      <p className="text-center text-sm text-slate-600">
        Não recebeu? Confira o spam ou <a href={caminho("/portal/entrar")} className="link">tente novamente</a>. Se seu e-mail mudou, procure a secretaria do sindicato.
      </p>
    </form>
  );
}
