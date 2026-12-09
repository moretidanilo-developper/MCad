"use client";
import { useFormulario } from "@/lib/use-formulario";
import { entrarEquipe } from "./actions";
import { Campo } from "@/components/ui";
import { ResultadoForm } from "@/components/resultado-form";

export function FormEntrar() {
  const [estado, acao, pendente] = useFormulario(entrarEquipe, undefined);
  return (
    <form onSubmit={acao} className="space-y-4">
      <Campo rotulo="E-mail">
        <input name="email" type="email" autoComplete="username" required className="campo" />
      </Campo>
      <Campo rotulo="Senha">
        <input name="senha" type="password" autoComplete="current-password" required className="campo" />
      </Campo>
      <ResultadoForm estado={estado} />
      <button className="btn-primario w-full" disabled={pendente}>
        {pendente ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
