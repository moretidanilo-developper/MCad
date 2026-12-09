"use client";
import { useState } from "react";
import { useFormulario } from "@/lib/use-formulario";
import { removerMensageria, salvarMensageria, testarMensageria } from "./mensageria-actions";
import { PROVEDORES } from "@/lib/mensageria/provedores";
import { Campo } from "@/components/ui";
import { ResultadoForm } from "@/components/resultado-form";

export interface ConfigMensageriaTela {
  canal: string; provedor: string; parametros: Record<string, string>; tem_token: boolean; testado_em: string | null;
}

export function FormMensageria({ c }: { c: ConfigMensageriaTela | null }) {
  const [estado, acao, pendente] = useFormulario(salvarMensageria, undefined);
  const [canal, setCanal] = useState(c?.canal ?? "desligado");
  const opcoes = PROVEDORES.filter((p) => p.canal === canal);
  const [prov, setProv] = useState(c && opcoes.some((p) => p.id === c.provedor) ? c.provedor : opcoes[0]?.id ?? "");
  const p = PROVEDORES.find((x) => x.id === prov && x.canal === canal);
  const mesmo = c?.provedor === p?.id;

  return (
    <form onSubmit={acao} className="grid gap-4 sm:grid-cols-6" autoComplete="off">
      <Campo rotulo="Canal" className="sm:col-span-2">
        <select name="canal" value={canal} className="campo"
          onChange={(e) => { setCanal(e.target.value); setProv(PROVEDORES.find((x) => x.canal === e.target.value)?.id ?? ""); }}>
          <option value="desligado">Desligado</option>
          <option value="whatsapp">WhatsApp</option>
          <option value="sms">SMS</option>
        </select>
      </Campo>
      {canal !== "desligado" && (
        <Campo rotulo="Provedor" className="sm:col-span-4">
          <select name="provedor" value={prov} onChange={(e) => setProv(e.target.value)} className="campo">
            {opcoes.map((o) => <option key={o.id} value={o.id}>{o.nome}: {o.custo}</option>)}
          </select>
        </Campo>
      )}
      {canal === "desligado" && <input type="hidden" name="provedor" value={c?.provedor ?? "whatsapp_meta"} />}
      {p && canal !== "desligado" && (
        <>
          <p className="text-sm text-slate-600 sm:col-span-6">{p.descricao}</p>
          {p.campos.map((f) => (
            <Campo key={`${p.id}-${f.chave}`} rotulo={f.rotulo} ajuda={f.ajuda} className="sm:col-span-3">
              <input name={`p_${f.chave}`} defaultValue={(mesmo ? c?.parametros?.[f.chave] : undefined) ?? f.padrao ?? ""} required={f.obrigatorio} className="campo" />
            </Campo>
          ))}
          <Campo rotulo={p.rotuloToken} className="sm:col-span-6"
            ajuda={mesmo && c?.tem_token ? "Já existe um token guardado. Deixe em branco para manter." : "Fica guardado criptografado e não aparece mais na tela."}>
            <input name="token" type="password" className="campo" autoComplete="new-password" required={!(mesmo && c?.tem_token)} />
          </Campo>
        </>
      )}
      <div className="space-y-2 sm:col-span-6">
        <ResultadoForm estado={estado} />
        <button className="btn-primario" disabled={pendente}>{pendente ? "Salvando…" : "Salvar"}</button>
      </div>
    </form>
  );
}

export function FormTesteMensageria() {
  const [estado, acao, pendente] = useFormulario(testarMensageria, undefined);
  return (
    <form onSubmit={acao} className="flex flex-wrap items-end gap-2">
      <Campo rotulo="Enviar código de teste para" className="w-72"><input name="para" inputMode="tel" placeholder="(11) 91234-5678" required className="campo" /></Campo>
      <button className="btn-secundario" disabled={pendente}>{pendente ? "Enviando…" : "Enviar teste"}</button>
      <div className="w-full"><ResultadoForm estado={estado} /></div>
    </form>
  );
}

export function BotaoRemoverMensageria() {
  const [estado, acao, pendente] = useFormulario(removerMensageria, undefined);
  return (
    <form onSubmit={acao} className="space-y-2">
      <button className="text-sm text-red-700 hover:underline" disabled={pendente}>Remover configuração e token</button>
      <ResultadoForm estado={estado} />
    </form>
  );
}
