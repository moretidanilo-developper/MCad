import { exigirAssociado } from "@/lib/auth";
import { brl, competencia, data } from "@/lib/format";
import type { Mensalidade } from "@/lib/tipos";
import { SeloMensalidade } from "@/components/ui";

export const instant = false;

export default async function Financeiro() {
  const { supabase, associado } = await exigirAssociado();
  const { data: lista } = await supabase
    .from("mensalidades").select("*").eq("associado_id", associado.id).neq("status", "cancelada")
    .order("competencia", { ascending: false }).limit(36);
  const hoje = new Date().toISOString().slice(0, 10);
  const mens = (lista ?? []) as Mensalidade[];
  const emAberto = mens.filter((m) => m.status === "aberta");
  const totalAberto = emAberto.reduce((t, m) => t + Number(m.valor), 0);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Mensalidades</h1>
      {associado.isento ? (
        <div className="cartao text-sm">Você está isento de mensalidade.</div>
      ) : (
        <div className={`cartao ${emAberto.length ? "border-amber-300" : "border-green-300"}`}>
          {emAberto.length ? (
            <>
              <p className="text-sm text-slate-600">Em aberto</p>
              <p className="text-2xl font-semibold">{brl(totalAberto)}</p>
              <p className="mt-1 text-sm text-slate-600">
                {emAberto.length} mensalidade(s). Para pagar ou pedir a segunda via, fale com a tesouraria do sindicato.
              </p>
            </>
          ) : (
            <p className="font-medium text-green-800">Você está em dia. Obrigado!</p>
          )}
        </div>
      )}
      <div className="cartao overflow-x-auto p-0">
        <table className="tabela">
          <thead><tr><th>Mês</th><th>Vencimento</th><th>Valor</th><th>Situação</th></tr></thead>
          <tbody>
            {mens.map((m) => (
              <tr key={m.id}>
                <td>{competencia(m.competencia)}</td>
                <td>{data(m.vencimento)}</td>
                <td className="tabular-nums">{brl(m.valor)}</td>
                <td><SeloMensalidade status={m.status} vencida={m.vencimento < hoje} /> {m.status === "paga" && <span className="text-xs text-slate-500">em {data(m.pago_em)}</span>}</td>
              </tr>
            ))}
            {mens.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-slate-500">Nenhuma mensalidade registrada.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
