import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirEquipe } from "@/lib/auth";
import { formatarCpf } from "@/lib/cpf";
import { data as fmtData, dataHora } from "@/lib/format";
import { buscarTodos } from "@/lib/planilha";
import { Aviso, Titulo } from "@/components/ui";
import { Disparo } from "../cliente";
import { encerrarCampanha, reenviarErros } from "../actions";
import type { ResumoCampanha } from "../page";

export const instant = false;

type Envio = { id: number; email: string | null; enviado_em: string | null; erro: string | null; confirmado_em: string | null; associados: { id: string; nome: string; cpf: string } };

export default async function Campanha({ params, searchParams }: PageProps<"/painel/recadastramento/[id]">) {
  const { supabase, entidade, pode } = await exigirEquipe("associados.ver");
  const { id } = await params;
  const { ver = "pendentes" } = (await searchParams) as { ver?: string };
  const { data } = await supabase.rpc("resumo_campanhas", { p_entidade: entidade.id });
  const c = ((data ?? []) as ResumoCampanha[]).find((x) => x.id === id);
  if (!c) notFound();
  const envios = await buscarTodos<Envio>((de, ate) =>
    supabase.from("campanha_envios").select("id, email, enviado_em, erro, confirmado_em, associados(id, nome, cpf)").eq("campanha_id", id).order("id").range(de, ate) as never,
  );
  const filtrados = envios.filter((e) => (ver === "confirmados" ? e.confirmado_em : ver === "erros" ? e.erro : !e.confirmado_em));
  const editar = pode("associados.editar") && !c.encerrada_em;
  const aba = (v: string, rotulo: string, n: number) => (
    <Link href={`?ver=${v}`} className={`rounded-md px-3 py-1.5 text-sm ${ver === v ? "bg-marca-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-300"}`}>{rotulo} ({n})</Link>
  );

  return (
    <>
      <p className="mb-2 text-sm"><Link href="/painel/recadastramento" className="link">← Recadastramento</Link></p>
      <Titulo acoes={editar && (
        <form action={encerrarCampanha}><input type="hidden" name="id" value={id} /><button className="btn-secundario">Encerrar campanha</button></form>
      )}>{c.titulo}</Titulo>
      {c.encerrada_em && <div className="mb-4"><Aviso>Campanha encerrada em {dataHora(c.encerrada_em)}.</Aviso></div>}
      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <div className="cartao"><p className="text-sm text-slate-500">Público</p><p className="text-2xl font-semibold">{Number(c.total)}</p>{c.prazo && <p className="text-xs text-slate-500">Prazo {fmtData(c.prazo)}</p>}</div>
        <div className="cartao"><p className="text-sm text-slate-500">E-mails enviados</p><p className="text-2xl font-semibold">{Number(c.enviados)}</p></div>
        <div className="cartao"><p className="text-sm text-slate-500">Sem e-mail ou com erro</p><p className="text-2xl font-semibold">{Number(c.com_erro)}</p></div>
        <div className="cartao"><p className="text-sm text-slate-500">Confirmaram os dados</p><p className="text-2xl font-semibold text-green-700">{Number(c.confirmados)}</p></div>
      </div>
      {editar && (
        <section className="cartao mb-6 space-y-3">
          <h2 className="font-semibold">Envio dos e-mails</h2>
          <Disparo id={id} pendentes={Number(c.pendentes_envio)} />
          {Number(c.com_erro) > 0 && (
            <form action={reenviarErros} className="text-sm">
              <input type="hidden" name="id" value={id} />
              Corrigiu o e-mail de alguém ou o SMTP? <button className="link">Tentar de novo os que deram erro</button>
            </form>
          )}
        </section>
      )}
      <div className="mb-3 flex flex-wrap gap-2">
        {aba("pendentes", "Ainda não confirmaram", envios.filter((e) => !e.confirmado_em).length)}
        {aba("confirmados", "Confirmaram", envios.filter((e) => e.confirmado_em).length)}
        {aba("erros", "Sem e-mail ou com erro", envios.filter((e) => e.erro).length)}
      </div>
      <div className="cartao overflow-x-auto p-0">
        <table className="tabela">
          <thead><tr><th>Associado</th><th>CPF</th><th>E-mail</th><th>Envio</th><th>Confirmação</th></tr></thead>
          <tbody>
            {filtrados.slice(0, 500).map((e) => (
              <tr key={e.id}>
                <td><Link className="link" href={`/painel/associados/${e.associados.id}`}>{e.associados.nome}</Link></td>
                <td className="whitespace-nowrap">{formatarCpf(e.associados.cpf)}</td>
                <td>{e.email ?? "—"}</td>
                <td className="text-xs">{e.erro ? <span className="text-red-700">{e.erro}</span> : e.enviado_em ? dataHora(e.enviado_em) : "Aguardando"}</td>
                <td className="text-xs">{e.confirmado_em ? <span className="text-green-700">{dataHora(e.confirmado_em)}</span> : "—"}</td>
              </tr>
            ))}
            {filtrados.length > 500 && <tr><td colSpan={5} className="py-3 text-center text-xs text-slate-500">Mostrando 500 de {filtrados.length}.</td></tr>}
            {!filtrados.length && <tr><td colSpan={5} className="py-6 text-center text-slate-500">Ninguém aqui.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
