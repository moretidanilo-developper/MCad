import Link from "next/link";
import { exigirSuperadmin } from "@/lib/auth";
import { formatarCnpj } from "@/lib/cnpj";
import { Aviso, Titulo } from "@/components/ui";
import { acessarCliente } from "./actions";


export interface ClientePlataforma {
  id: string; nome: string; sigla: string | null; cnpj: string | null; ativo: boolean;
  responsavel: string | null; email_contato: string | null; telefone_contato: string | null; criado_em: string;
  associados: number; associados_ativos: number; usuarios: number; administradores: string | null;
}

export default async function Clientes() {
  const { supabase } = await exigirSuperadmin();
  const { data, error } = await supabase.rpc("plataforma_clientes");
  const clientes = (data ?? []) as ClientePlataforma[];
  const ativos = clientes.filter((c) => c.ativo);
  const totalAssociados = ativos.reduce((s, c) => s + Number(c.associados_ativos), 0);

  return (
    <>
      <Titulo acoes={<Link href="/plataforma/clientes/novo" className="btn-primario">Novo cliente</Link>}>Clientes</Titulo>
      {error && <Aviso tipo="erro">Não foi possível carregar os clientes.</Aviso>}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="cartao"><p className="text-sm text-slate-500">Clientes ativos</p><p className="text-2xl font-semibold">{ativos.length}</p></div>
        <div className="cartao"><p className="text-sm text-slate-500">Suspensos</p><p className="text-2xl font-semibold">{clientes.length - ativos.length}</p></div>
        <div className="cartao"><p className="text-sm text-slate-500">Associados ativos (todos os clientes)</p><p className="text-2xl font-semibold">{totalAssociados.toLocaleString("pt-BR")}</p></div>
      </div>
      {clientes.length === 0 ? (
        <div className="cartao text-center text-slate-600">
          <p className="mb-3">Nenhum cliente cadastrado ainda.</p>
          <Link href="/plataforma/clientes/novo" className="btn-primario">Cadastrar o primeiro cliente</Link>
        </div>
      ) : (
        <div className="cartao overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-3">Cliente</th><th className="px-4 py-3">CNPJ</th><th className="px-4 py-3">Administrador</th><th className="px-4 py-3 text-right">Associados</th><th className="px-4 py-3 text-right">Usuários</th><th className="px-4 py-3">Situação</th><th className="px-4 py-3"></th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {clientes.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3"><Link href={`/plataforma/clientes/${c.id}`} className="link font-medium">{c.nome}</Link>{c.sigla && <span className="ml-2 text-slate-500">{c.sigla}</span>}</td>
                  <td className="whitespace-nowrap px-4 py-3">{formatarCnpj(c.cnpj)}</td>
                  <td className="px-4 py-3 text-slate-600">{c.administradores ?? <span className="text-amber-700">Sem administrador</span>}</td>
                  <td className="px-4 py-3 text-right">{Number(c.associados_ativos)} <span className="text-slate-400">/ {Number(c.associados)}</span></td>
                  <td className="px-4 py-3 text-right">{Number(c.usuarios)}</td>
                  <td className="px-4 py-3">{c.ativo
                    ? <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">Ativo</span>
                    : <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">Suspenso</span>}</td>
                  <td className="px-4 py-3 text-right">
                    <form action={acessarCliente}><input type="hidden" name="id" value={c.id} /><button className="btn-secundario whitespace-nowrap py-1 text-sm">Acessar painel</button></form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-4 text-xs text-slate-500">Em \u201cAcessar painel\u201d você entra no cliente com acesso de administrador. Cada acesso e cada alteração ficam registrados na auditoria do cliente (LGPD).</p>
    </>
  );
}
