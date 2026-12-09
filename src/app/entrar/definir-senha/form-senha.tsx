"use client";
import { useFormulario } from "@/lib/use-formulario";
import { definirSenha } from "../actions";
import { Campo } from "@/components/ui";
import { ResultadoForm } from "@/components/resultado-form";

export function FormSenha() {
  const [estado, acao, pendente] = useFormulario(definirSenha, undefined);
  return (
    <form onSubmit={acao} className="space-y-4">
      <Campo rotulo="Nova senha" ajuda="Mínimo de 10 caracteres.">
        <input name="senha" type="password" autoComplete="new-password" minLength={10} required className="campo" />
      </Campo>
      <Campo rotulo="Confirme a senha">
        <input name="confirmacao" type="password" autoComplete="new-password" required className="campo" />
      </Campo>
      <ResultadoForm estado={estado} />
      <button className="btn-primario w-full" disabled={pendente}>Salvar senha</button>
    </form>
  );
}
