"use client";
import { useFormulario } from "@/lib/use-formulario";
import { pedirLgpd } from "../../actions";
import { Campo } from "@/components/ui";
import { ResultadoForm } from "@/components/resultado-form";

export function FormLgpd() {
  const [estado, acao, pendente] = useFormulario(pedirLgpd, undefined);
  return (
    <form onSubmit={acao} className="space-y-3">
      <Campo rotulo="O que você quer pedir?">
        <select name="tipo" className="campo" required>
          <option value="copia">Cópia completa dos meus dados</option>
          <option value="anonimizacao">Anonimizar meus dados</option>
          <option value="exclusao">Excluir meus dados</option>
          <option value="outro">Outro pedido</option>
        </select>
      </Campo>
      <Campo rotulo="Detalhes (opcional)"><textarea name="descricao" rows={3} className="campo" /></Campo>
      <p className="text-xs text-slate-500">
        Exclusão e anonimização podem encerrar sua filiação. Alguns dados precisam ser guardados por obrigação legal (por exemplo, registros financeiros).
      </p>
      <ResultadoForm estado={estado} />
      <button className="btn-secundario" disabled={pendente}>Enviar pedido</button>
    </form>
  );
}
