"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useFormulario } from "@/lib/use-formulario";
import { criarCampanha, enviarLote } from "./actions";
import { Campo } from "@/components/ui";
import { ResultadoForm } from "@/components/resultado-form";
import { ROTULO_STATUS, STATUS_FILIACAO } from "@/lib/tipos";

export function FormCampanha() {
  const [estado, acao, pendente] = useFormulario(criarCampanha, undefined);
  return (
    <form onSubmit={acao} className="grid gap-4 sm:grid-cols-6">
      <Campo rotulo="Título (vai no assunto do e-mail)" className="sm:col-span-4"><input name="titulo" defaultValue={`Recadastramento ${new Date().getFullYear()}`} required className="campo" /></Campo>
      <Campo rotulo="Prazo (opcional)" className="sm:col-span-2"><input name="prazo" type="date" className="campo" /></Campo>
      <Campo rotulo="Mensagem (opcional)" className="sm:col-span-6" ajuda="Se ficar em branco, usamos um texto padrão pedindo para conferir e atualizar os dados.">
        <textarea name="mensagem" rows={3} className="campo" />
      </Campo>
      <fieldset className="sm:col-span-6">
        <legend className="rotulo">Enviar para associados com situação</legend>
        <div className="flex flex-wrap gap-4 text-sm">
          {STATUS_FILIACAO.map((s) => (
            <label key={s} className="flex items-center gap-2">
              <input type="checkbox" name="publico" value={s} defaultChecked={s === "ativo" || s === "inadimplente"} /> {ROTULO_STATUS[s]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="space-y-2 sm:col-span-6">
        <ResultadoForm estado={estado} />
        <button className="btn-primario" disabled={pendente}>{pendente ? "Criando…" : "Criar campanha"}</button>
        <p className="text-xs text-slate-500">Nada é enviado ainda: na próxima tela você confere os números e dispara.</p>
      </div>
    </form>
  );
}

export function Disparo({ id, pendentes }: { id: string; pendentes: number }) {
  const router = useRouter();
  const [rodando, setRodando] = useState(false);
  const [feitos, setFeitos] = useState({ enviados: 0, erros: 0 });
  const [restantes, setRestantes] = useState(pendentes);
  const [erro, setErro] = useState<string | null>(null);

  async function disparar() {
    setRodando(true); setErro(null);
    let total = { enviados: 0, erros: 0 };
    try {
      for (;;) {
        const r = await enviarLote(id);
        if (r.erro) { setErro(r.erro); break; }
        total = { enviados: total.enviados + r.enviados, erros: total.erros + r.erros };
        setFeitos(total); setRestantes(r.restantes);
        if (r.restantes <= 0 || r.enviados + r.erros === 0) break;
      }
    } catch {
      setErro("A conexão caiu no meio do envio. Clique de novo para continuar de onde parou.");
    }
    setRodando(false);
    router.refresh();
  }

  if (restantes <= 0 && !rodando) return <p className="text-sm text-green-800">Todos os e-mails desta campanha já foram processados.</p>;
  const pct = pendentes ? Math.round(((pendentes - restantes) / pendentes) * 100) : 100;
  return (
    <div className="space-y-3">
      <button className="btn-primario" onClick={disparar} disabled={rodando}>
        {rodando ? `Enviando… faltam ${restantes.toLocaleString("pt-BR")}` : `Enviar ${restantes.toLocaleString("pt-BR")} e-mail(s)`}
      </button>
      {(rodando || feitos.enviados + feitos.erros > 0) && (
        <div aria-live="polite" className="space-y-1">
          <div className="h-2 w-full overflow-hidden rounded bg-slate-200"><div className="h-full bg-marca-600 transition-all" style={{ width: `${pct}%` }} /></div>
          <p className="text-xs text-slate-600">{feitos.enviados} enviado(s), {feitos.erros} com erro. Mantenha esta página aberta até terminar.</p>
        </div>
      )}
      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
    </div>
  );
}
