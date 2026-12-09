import Link from "next/link";
import { buscarTodos } from "@/lib/planilha";
import { exigirEquipe } from "@/lib/auth";
import { brl } from "@/lib/format";
import { ROTULO_STATUS, STATUS_FILIACAO } from "@/lib/tipos";
import { Aviso, Titulo } from "@/components/ui";

export const instant = false;

export default async function Painel({ searchParams }: PageProps<"/painel">) {
  const { supabase, pode, entidade } = await exigirEquipe();
  const { erro } = await searchParams;

  const contagens = await Promise.all(
    STATUS_FILIACAO.map((s) =>
      supabase.from("associados").select("id", { count: "exact", head: true }).eq("entidade_id", entidade.id).eq("status", s),
    ),
  );

  const hoje = new Date().toISOString().slice(0, 10);
  const [{ count: pendentes }, vencidas] = await Promise.all([
    pode("solicitacoes.ver")
      ? supabase.from("solicitacoes_alteracao").select("id", { count: "exact", head: true }).eq("entidade_id", entidade.id).eq("status", "pendente")
      : Promise.resolve({ count: null }),
    pode("mensalidades.ver")
      ? buscarTodos<{ valor: number }>((de, ate) =>
          supabase.from("mensalidades").select("valor").eq("entidade_id", entidade.id).eq("status", "aberta").lt("vencimento", hoje).order("id").range(de, ate),
        ).then((data) => ({ data }))
      : Promise.resolve({ data: null }),
  ]);
  const totalVencido = (vencidas.data ?? []).reduce((s, m) => s + Number(m.valor), 0);

  return (
    <>
      <Titulo>Visão geral</Titulo>
      {erro === "permissao" && <div className="mb-4"><Aviso tipo="erro">Seu perfil não tem acesso a essa área.</Aviso></div>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STATUS_FILIACAO.map((s, i) => (
          <Link key={s} href={`/painel/associados?status=${s}`} className="cartao hover:border-marca-600">
            <p className="text-sm text-slate-600">{ROTULO_STATUS[s]}</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums">{contagens[i].count ?? 0}</p>
          </Link>
        ))}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {pendentes !== null && (
          <Link href="/painel/solicitacoes" className="cartao hover:border-marca-600">
            <p className="text-sm text-slate-600">Atualizações aguardando validação</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums">{pendentes ?? 0}</p>
          </Link>
        )}
        {vencidas.data && (
          <Link href="/painel/mensalidades?filtro=vencidas" className="cartao hover:border-marca-600">
            <p className="text-sm text-slate-600">Mensalidades vencidas em aberto</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums">{vencidas.data.length}</p>
            <p className="text-sm text-slate-500">{brl(totalVencido)}</p>
          </Link>
        )}
      </div>
    </>
  );
}
