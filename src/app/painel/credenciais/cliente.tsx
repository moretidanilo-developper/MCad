"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ResultadoForm } from "@/components/resultado-form";
import type { Resultado } from "@/lib/tipos";
import { emitirCredencial } from "./actions";

export function CopiarLink({ url, rotulo = "Copiar link" }: { url: string; rotulo?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className="btn-secundario" onClick={() => navigator.clipboard?.writeText(url).then(() => { setOk(true); setTimeout(() => setOk(false), 2000); })}>
      {ok ? "Copiado" : rotulo}
    </button>
  );
}

export function BotaoEmitir({ id, liberado, reemitir }: { id: string; liberado: boolean; reemitir: boolean }) {
  const [estado, setEstado] = useState<Resultado>(undefined);
  const [pendente, iniciar] = useTransition();
  const router = useRouter();
  return (
    <div className="space-y-2">
      <button
        type="button"
        className="btn-primario w-full"
        disabled={!liberado || pendente}
        onClick={() => iniciar(async () => {
          const fd = new FormData(); fd.set("id", id);
          const r: Resultado = await emitirCredencial(undefined, fd).catch(() => ({ erro: "Falha de conexão. Tente de novo." }));
          setEstado(r);
          if (r?.ok) router.refresh();
        })}
      >
        {pendente ? "Emitindo…" : reemitir ? "Emitir nova credencial (renova a validade)" : "Emitir credencial"}
      </button>
      <ResultadoForm estado={estado} />
    </div>
  );
}
