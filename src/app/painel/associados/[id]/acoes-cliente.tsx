"use client";
import { useFormulario } from "@/lib/use-formulario";
import { alterarStatus, enviarFoto } from "../actions";
import { Campo } from "@/components/ui";
import { ResultadoForm } from "@/components/resultado-form";
import { ROTULO_STATUS, STATUS_FILIACAO, type StatusFiliacao } from "@/lib/tipos";

export function FormStatus({ id, atual, podeDesfiliar }: { id: string; atual: StatusFiliacao; podeDesfiliar: boolean }) {
  const [estado, acao, pendente] = useFormulario(alterarStatus, undefined);
  return (
    <form onSubmit={acao} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <Campo rotulo="Nova situação">
        <select name="status" defaultValue={atual} className="campo">
          {STATUS_FILIACAO.filter((s) => s !== "desfiliado" || podeDesfiliar).map((s) => (
            <option key={s} value={s}>{ROTULO_STATUS[s]}</option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Motivo *">
        <input name="motivo" required className="campo" placeholder="Ex.: pedido do associado, aposentadoria" />
      </Campo>
      {!podeDesfiliar && <p className="text-xs text-slate-500">Seu perfil não pode desfiliar. Peça a quem tem essa permissão.</p>}
      <ResultadoForm estado={estado} />
      <button className="btn-secundario w-full" disabled={pendente}>Alterar situação</button>
    </form>
  );
}

export function FormFoto({ id }: { id: string }) {
  const [estado, acao, pendente] = useFormulario(enviarFoto, undefined);
  return (
    <form onSubmit={acao} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <input type="file" name="foto" accept="image/jpeg,image/png,image/webp" required className="block w-full text-sm" aria-label="Foto 3x4" />
      <ResultadoForm estado={estado} />
      <button className="btn-secundario w-full" disabled={pendente}>{pendente ? "Enviando…" : "Enviar foto"}</button>
    </form>
  );
}
