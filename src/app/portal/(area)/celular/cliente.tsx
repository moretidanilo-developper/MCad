"use client";
import { useFormulario } from "@/lib/use-formulario";
import { confirmarCodigo, pedirCodigo } from "./actions";
import { Campo } from "@/components/ui";
import { ResultadoForm } from "@/components/resultado-form";

export function ConfirmarCelular({ meio }: { meio: string }) {
  const [enviado, pedir, enviando] = useFormulario(pedirCodigo, undefined);
  const [conferido, conferir, conferindo] = useFormulario(confirmarCodigo, undefined);
  return (
    <div className="space-y-6">
      <form onSubmit={pedir} className="space-y-2">
        <button className="btn-primario" disabled={enviando}>{enviando ? "Enviando…" : `Receber código por ${meio}`}</button>
        <ResultadoForm estado={enviado} />
      </form>
      {enviado?.ok && (
        <form onSubmit={conferir} className="flex flex-wrap items-end gap-2">
          <Campo rotulo="Código recebido" className="w-48">
            <input name="codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="000000" required className="campo text-center font-mono text-lg tracking-widest" />
          </Campo>
          <button className="btn-secundario" disabled={conferindo}>{conferindo ? "Conferindo…" : "Confirmar"}</button>
          <div className="w-full"><ResultadoForm estado={conferido} /></div>
        </form>
      )}
    </div>
  );
}
