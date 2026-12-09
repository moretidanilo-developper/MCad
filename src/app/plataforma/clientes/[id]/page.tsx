import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirSuperadmin } from "@/lib/auth";
import { formatarCnpj } from "@/lib/cnpj";
import { dataHora } from "@/lib/format";
import { Aviso, Titulo } from "@/components/ui";
import { BotaoSituacao, FormEditarCliente, FormNovoAdministrador } from "../../forms";
import { acessarCliente } from "../../actions";
import type { ClientePlataforma } from "../../page";


export default async function Cliente({ params, searchParams }: PageProps<"/plataforma/clientes/[id]">) {
  const { supabase } = await exigirSuperadmin();
  const { id } = await params;
  const { criado, aviso } = await searchParams;
  const [{ data: conta }, { data: resumo }, { data: equipe }] = await Promise.all([
    supabase.from("entidades").select("*").eq("id", id).maybeSingle(),
    supabase.rpc("plataforma_clientes"),
    supabase.from("membros_equipe").select("id, nome, email, ativo, criado_em, perfis_acesso(nome, administrador)").eq("entidade_id", id).order("nome"),
  ]);
  if (!conta) notFound();
  const r = ((resumo ?? []) as ClientePlataforma[]).find((x) => x.id === id);

  return (
    <>
      <p className="mb-2 text-sm"><Link href="/plataforma" className="link">← Clientes</Link></p>
      <Titulo acoes={<div className="flex gap-2"><form action={acessarCliente}><input type="hidden" name="id" value={id} /><button className="btn-primario">Acessar painel</button></form><BotaoSituacao id={id} ativo={conta.ativo} /></div>}>
        {conta.nome}{" "}
        {conta.ativo ? <span className="align-middle rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">Ativo</span>
          : <span className="align-middle rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">Suspenso</span>}
      </Titulo>
      <div className="mb-4 space-y-2">
        {criado && <Aviso tipo="ok">Cliente criado. O convite foi enviado ao administrador.</Aviso>}
        {typeof aviso === "string" && <Aviso tipo="erro">{aviso}</Aviso>}
        {!conta.ativo && <Aviso tipo="erro">Cliente suspenso: a equipe não consegue entrar e as carteirinhas aparecem como inativas na validação.</Aviso>}
      </div>
      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <div className="cartao"><p className="text-sm text-slate-500">CNPJ</p><p className="font-semibold">{formatarCnpj(conta.cnpj)}</p></div>
        <div className="cartao"><p className="text-sm text-slate-500">Associados ativos</p><p className="text-2xl font-semibold">{Number(r?.associados_ativos ?? 0)}</p></div>
        <div className="cartao"><p className="text-sm text-slate-500">Associados no total</p><p className="text-2xl font-semibold">{Number(r?.associados ?? 0)}</p></div>
        <div className="cartao"><p className="text-sm text-slate-500">Cliente desde</p><p className="font-semibold">{dataHora(conta.criado_em)}</p></div>
      </div>
      <section className="cartao mb-6">
        <h2 className="mb-3 font-semibold">Usuários do cliente</h2>
        {(equipe ?? []).length === 0 ? <p className="text-sm text-amber-700">Nenhum usuário. Convide um administrador abaixo.</p> : (
          <ul className="mb-4 divide-y divide-slate-100 text-sm">
            {(equipe ?? []).map((m) => {
              const p = m.perfis_acesso as unknown as { nome: string; administrador: boolean } | null;
              return (
                <li key={m.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <span><b>{m.nome}</b> <span className="text-slate-500">{m.email}</span></span>
                  <span className="text-slate-600">{p?.nome}{!m.ativo && " · bloqueado"}</span>
                </li>
              );
            })}
          </ul>
        )}
        <h3 className="mb-2 mt-4 text-sm font-medium">Adicionar administrador</h3>
        <FormNovoAdministrador id={id} />
      </section>
      <section className="cartao">
        <h2 className="mb-4 font-semibold">Dados da conta</h2>
        <FormEditarCliente c={conta} />
      </section>
    </>
  );
}
