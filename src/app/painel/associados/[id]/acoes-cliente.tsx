"use client";
import { useState, useTransition } from "react";
import { CapturaFoto } from "@/components/captura-foto";
import { useRouter } from "next/navigation";
import { useFormulario } from "@/lib/use-formulario";
import { alterarStatus, enviarFoto, renovarCarteirinha } from "../actions";
import { Campo } from "@/components/ui";
import { ResultadoForm } from "@/components/resultado-form";
import { ROTULO_STATUS, STATUS_FILIACAO, type Resultado, type StatusFiliacao } from "@/lib/tipos";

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

export function FormFoto({ id, temFoto }: { id: string; temFoto: boolean }) {
  const [estado, setEstado] = useState<Resultado>(undefined);
  const [pendente, iniciar] = useTransition();
  const router = useRouter();

  function enviar(blob: Blob) {
    const fd = new FormData();
    fd.set("id", id);
    fd.set("foto", new File([blob], "foto.jpg", { type: "image/jpeg" }));
    iniciar(async () => {
      const r: Resultado = await enviarFoto(undefined, fd).catch(() => ({ erro: "Falha de conexão ao enviar a foto. Tente de novo." }));
      setEstado(r);
      if (r?.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      <CapturaFoto onFoto={enviar} onErro={(erro) => setEstado({ erro })} desabilitado={pendente} temFoto={temFoto} />
      {pendente && <p className="text-sm text-slate-600">Enviando a foto…</p>}
      <ResultadoForm estado={estado} />
    </div>
  );
}

export function FormNovoQr({ id }: { id: string }) {
  const [estado, acao, pendente] = useFormulario(renovarCarteirinha, undefined);
  return (
    <form onSubmit={acao} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <ResultadoForm estado={estado} />
      <button className="btn-secundario w-full" disabled={pendente}>{pendente ? "Gerando…" : "Renovar validade e gerar novo QR"}</button>
      <p className="text-xs text-slate-500">O QR anterior deixa de valer.</p>
    </form>
  );
}
