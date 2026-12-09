"use client";
import { useActionState } from "react";
import { enviarCodigo, verificarCodigo, type EstadoPortal } from "./actions";
import { Aviso, Campo } from "@/components/ui";
import { caminho } from "@/lib/caminho";

function mascaraCpf(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  return d
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

export function FormPortal() {
  const [estado, acaoCpf, pendenteCpf] = useActionState(enviarCodigo, { etapa: "cpf" } as EstadoPortal);
  const [estadoCodigo, acaoCodigo, pendenteCodigo] = useActionState(verificarCodigo, undefined);

  if (estado.etapa === "cpf") {
    return (
      <form action={acaoCpf} className="space-y-4">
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
          {pendenteCpf ? "Enviando…" : "Receber código por e-mail"}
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
