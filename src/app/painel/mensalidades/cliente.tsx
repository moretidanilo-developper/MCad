"use client";
import { useFormulario } from "@/lib/use-formulario";
import { useState } from "react";
import { darBaixa, gerarMensalidades, recalcularInadimplencia } from "./actions";
import { ResultadoForm } from "@/components/resultado-form";

export function FormGerar({ competencia }: { competencia: string }) {
  const [estado, acao, pendente] = useFormulario(gerarMensalidades, undefined);
  return (
    <form onSubmit={acao} className="space-y-2">
      <input type="hidden" name="competencia" value={competencia} />
      <button className="btn-primario w-full" disabled={pendente}>{pendente ? "Gerando…" : `Gerar mensalidades de ${competencia.split("-").reverse().join("/")}`}</button>
      <ResultadoForm estado={estado} />
    </form>
  );
}

export function FormInadimplencia({ meses }: { meses: number }) {
  const [estado, acao, pendente] = useFormulario(recalcularInadimplencia, undefined);
  return (
    <form onSubmit={acao} className="space-y-2">
      <button className="btn-secundario w-full" disabled={pendente}>{pendente ? "Recalculando…" : "Atualizar inadimplência"}</button>
      <p className="text-xs text-slate-500">Marca como inadimplente quem tem {meses} ou mais mensalidades vencidas, e reativa quem regularizou.</p>
      <ResultadoForm estado={estado} />
    </form>
  );
}

export function BotaoBaixa({ id, valor }: { id: string; valor: number }) {
  const [aberto, setAberto] = useState(false);
  const [estado, acao, pendente] = useFormulario(darBaixa, undefined);
  if (estado?.ok) return <span className="text-xs text-green-700">Pago</span>;
  if (!aberto) return <button className="link text-sm" onClick={() => setAberto(true)}>Dar baixa</button>;
  const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  return (
    <form onSubmit={acao} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <input type="date" name="pago_em" defaultValue={hoje} required className="campo w-36 py-1" aria-label="Data do pagamento" />
      <input name="valor_pago" defaultValue={valor.toFixed(2).replace(".", ",")} className="campo w-24 py-1" aria-label="Valor pago" />
      <select name="forma" className="campo w-32 py-1" aria-label="Forma de pagamento">
        <option>PIX</option><option>Boleto</option><option>Dinheiro</option><option>Desconto em folha</option><option>Transferência</option>
      </select>
      <button className="btn-primario py-1" disabled={pendente}>OK</button>
      <button type="button" className="link text-sm" onClick={() => setAberto(false)}>Cancelar</button>
      <ResultadoForm estado={estado} />
    </form>
  );
}
