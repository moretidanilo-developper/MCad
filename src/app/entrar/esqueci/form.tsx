"use client";
import { useFormulario } from "@/lib/use-formulario";
import { pedirNovaSenha } from "../actions";
import { Campo } from "@/components/ui";
import { ResultadoForm } from "@/components/resultado-form";

export function FormEsqueci() {
  const [estado, acao, pendente] = useFormulario(pedirNovaSenha, undefined);
  return (
    <form onSubmit={acao} className="space-y-4">
      <Campo rotulo="E-mail">
        <input name="email" type="email" autoComplete="username" required className="campo" />
      </Campo>
      <ResultadoForm estado={estado} />
      <button className="btn-primario w-full" disabled={pendente}>{pendente ? "Enviando…" : "Enviar link"}</button>
    </form>
  );
}
