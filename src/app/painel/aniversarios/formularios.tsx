"use client";
import { useState } from "react";
import { useFormulario } from "@/lib/use-formulario";
import { ResultadoForm } from "@/components/resultado-form";
import { Campo } from "@/components/ui";
import { atualizarStatus, enviarParaAprovacao, enviarTeste, ligarEnvio, salvarConta } from "./actions";

export function FormMensagem({ texto }: { texto: string }) {
  const [estado, acao, pendente] = useFormulario(enviarParaAprovacao, undefined);
  const [t, setT] = useState(texto);
  return (
    <form onSubmit={acao} className="space-y-3">
      <Campo rotulo="Mensagem">
        <textarea name="texto" rows={5} value={t} onChange={(e) => setT(e.target.value)} maxLength={900} className="campo" />
      </Campo>
      <div className="rounded-lg bg-[#e7ffdb] p-3 text-sm text-slate-900 shadow-sm" aria-label="Prévia">
        <p className="mb-1 text-xs text-slate-500">Prévia no WhatsApp</p>
        <p className="whitespace-pre-wrap">{t.replaceAll("{nome}", "Maria")}</p>
      </div>
      <ResultadoForm estado={estado} />
      <button className="btn-primario" disabled={pendente}>{pendente ? "Enviando…" : "Salvar e enviar para aprovação"}</button>
    </form>
  );
}

export function BotaoStatus() {
  const [estado, acao, pendente] = useFormulario(async () => atualizarStatus(), undefined);
  return (
    <form onSubmit={acao} className="space-y-2">
      <ResultadoForm estado={estado} />
      <button className="btn-secundario" disabled={pendente}>{pendente ? "Consultando…" : "Atualizar status da aprovação"}</button>
    </form>
  );
}

export function FormLigar({ ativo, aprovado }: { ativo: boolean; aprovado: boolean }) {
  const [estado, acao, pendente] = useFormulario(ligarEnvio, undefined);
  return (
    <form onSubmit={acao} className="flex flex-wrap items-center justify-between gap-3">
      <input type="hidden" name="ativo" value={ativo ? "0" : "1"} />
      <p className="text-sm">
        Envio automático: <b className={ativo ? "text-green-700" : "text-slate-600"}>{ativo ? "ligado (todo dia às 9h)" : "desligado"}</b>
        {!aprovado && !ativo && <span className="block text-xs text-slate-500">Liga depois que a Meta aprovar a mensagem.</span>}
      </p>
      <button className={ativo ? "btn-secundario" : "btn-primario"} disabled={pendente || (!ativo && !aprovado)}>{ativo ? "Desligar" : "Ligar envio automático"}</button>
      <div className="w-full"><ResultadoForm estado={estado} /></div>
    </form>
  );
}

export function FormTeste() {
  const [estado, acao, pendente] = useFormulario(enviarTeste, undefined);
  return (
    <form onSubmit={acao} className="flex flex-wrap items-end gap-2">
      <Campo rotulo="Enviar um teste para" className="flex-1">
        <input name="para" type="tel" placeholder="(11) 90000-0000" className="campo" required />
      </Campo>
      <button className="btn-secundario" disabled={pendente}>{pendente ? "Enviando…" : "Enviar teste"}</button>
      <div className="w-full"><ResultadoForm estado={estado} /></div>
    </form>
  );
}

export function FormConta({ phone, waba, temToken }: { phone: string; waba: string; temToken: boolean }) {
  const [estado, acao, pendente] = useFormulario(salvarConta, undefined);
  return (
    <form onSubmit={acao} className="space-y-3">
      <Campo rotulo="ID do número de telefone"><input name="phone_number_id" defaultValue={phone} inputMode="numeric" className="campo" /></Campo>
      <Campo rotulo="ID da conta do WhatsApp Business (WABA)"><input name="waba_id" defaultValue={waba} inputMode="numeric" className="campo" /></Campo>
      <Campo rotulo={temToken ? "Token de acesso (guardado; preencha só para trocar)" : "Token de acesso permanente"}>
        <input name="token" type="password" autoComplete="off" className="campo" />
      </Campo>
      <ResultadoForm estado={estado} />
      <button className="btn-secundario" disabled={pendente}>{pendente ? "Salvando…" : "Salvar conta"}</button>
    </form>
  );
}
