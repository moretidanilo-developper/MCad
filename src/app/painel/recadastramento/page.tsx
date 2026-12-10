import Link from "next/link";
import { exigirEquipe } from "@/lib/auth";
import { data as fmtData } from "@/lib/format";
import { Titulo } from "@/components/ui";
import { FormCampanha } from "./cliente";


export interface ResumoCampanha {
  id: string; titulo: string; prazo: string | null; criado_em: string; encerrada_em: string | null;
  total: number; enviados: number; com_erro: number; pendentes_envio: number; confirmados: number;
}

export default async function Recadastramento() {
  const { supabase, entidade, pode } = await exigirEquipe("associados.ver");
  const { data } = await supabase.rpc("resumo_campanhas", { p_entidade: entidade.id });
  const campanhas = (data ?? []) as ResumoCampanha[];
  return (
    <>
      <Titulo acoes={<Link href="/painel/cartaz" className="btn-secundario">Cartaz com QR Code</Link>}>Recadastramento</Titulo>
      <p className="mb-6 max-w-3xl text-sm text-slate-600">
        Envie um e-mail para os associados pedindo que confiram e atualizem os dados no portal. Eles entram só com o CPF e um código
        recebido por e-mail. Aqui você acompanha quem já confirmou.
      </p>
      <div className="cartao mb-6 overflow-x-auto p-0">
        <table className="tabela">
          <thead><tr><th>Campanha</th><th>Criada em</th><th>Prazo</th><th className="text-right">Público</th><th className="text-right">Enviados</th><th className="text-right">Confirmaram</th><th /></tr></thead>
          <tbody>
            {campanhas.map((c) => (
              <tr key={c.id}>
                <td><Link className="link font-medium" href={`/painel/recadastramento/${c.id}`}>{c.titulo}</Link></td>
                <td>{fmtData(c.criado_em)}</td>
                <td>{fmtData(c.prazo)}</td>
                <td className="text-right tabular-nums">{Number(c.total)}</td>
                <td className="text-right tabular-nums">{Number(c.enviados)}</td>
                <td className="text-right tabular-nums">{Number(c.confirmados)} ({c.total ? Math.round((Number(c.confirmados) / Number(c.total)) * 100) : 0}%)</td>
                <td>{c.encerrada_em ? <span className="text-xs text-slate-500">Encerrada</span> : <span className="text-xs text-green-700">Aberta</span>}</td>
              </tr>
            ))}
            {!campanhas.length && <tr><td colSpan={7} className="py-6 text-center text-slate-500">Nenhuma campanha ainda.</td></tr>}
          </tbody>
        </table>
      </div>
      {pode("associados.editar") && (
        <section className="cartao">
          <h2 className="mb-4 font-semibold">Nova campanha</h2>
          <FormCampanha />
        </section>
      )}
    </>
  );
}
