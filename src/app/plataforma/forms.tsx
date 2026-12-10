"use client";
import { useFormulario } from "@/lib/use-formulario";
import { adicionarAdministrador, alterarSituacaoCliente, criarCliente, salvarCliente } from "./actions";
import { Campo } from "@/components/ui";
import { ResultadoForm } from "@/components/resultado-form";
import { formatarCnpj } from "@/lib/cnpj";

export interface ContaCliente {
  id?: string; nome?: string; sigla?: string | null; cnpj?: string | null; responsavel?: string | null;
  email_contato?: string | null; telefone_contato?: string | null; observacoes?: string | null;
}

function CamposConta({ c }: { c?: ContaCliente }) {
  return (
    <>
      <Campo rotulo="Razão social / nome" className="sm:col-span-4"><input name="nome" defaultValue={c?.nome ?? ""} required className="campo" /></Campo>
      <Campo rotulo="Sigla ou nome curto" className="sm:col-span-2"><input name="sigla" defaultValue={c?.sigla ?? ""} className="campo" /></Campo>
      <Campo rotulo="CNPJ" className="sm:col-span-2"><input name="cnpj" defaultValue={formatarCnpj(c?.cnpj)} placeholder="00.000.000/0000-00" inputMode="numeric" required className="campo" /></Campo>
      <Campo rotulo="Responsável pelo contrato" className="sm:col-span-4"><input name="responsavel" defaultValue={c?.responsavel ?? ""} className="campo" /></Campo>
      <Campo rotulo="E-mail de contato" className="sm:col-span-3"><input name="email_contato" type="email" defaultValue={c?.email_contato ?? ""} className="campo" /></Campo>
      <Campo rotulo="Telefone de contato" className="sm:col-span-3"><input name="telefone_contato" defaultValue={c?.telefone_contato ?? ""} className="campo" /></Campo>
      <Campo rotulo="Observações internas" className="sm:col-span-6"><textarea name="observacoes" defaultValue={c?.observacoes ?? ""} rows={2} className="campo" /></Campo>
    </>
  );
}

export function FormNovoCliente() {
  const [estado, acao, pendente] = useFormulario(criarCliente, undefined);
  if (estado?.cliente) return <ResultadoForm estado={estado} />;
  return (
    <form onSubmit={acao} className="grid gap-4 sm:grid-cols-6">
      <h2 className="font-semibold sm:col-span-6">Dados da conta</h2>
      <CamposConta />
      <Campo rotulo="Mensalidade padrão do associado (R$)" className="sm:col-span-2" ajuda="O cliente pode mudar depois.">
        <input name="valor_mensalidade_padrao" defaultValue="0,00" inputMode="decimal" className="campo" />
      </Campo>
      <h2 className="mt-4 font-semibold sm:col-span-6">Primeiro administrador do cliente</h2>
      <p className="-mt-2 text-sm text-slate-600 sm:col-span-6">O sistema gera uma senha provisória para você repassar. No primeiro acesso, ele é obrigado a criar a própria senha e configurar o 2FA. Depois, ele mesmo cadastra os usuários do cliente.</p>
      <Campo rotulo="Nome" className="sm:col-span-3"><input name="admin_nome" required className="campo" /></Campo>
      <Campo rotulo="E-mail" className="sm:col-span-3"><input name="admin_email" type="email" required className="campo" /></Campo>
      <div className="space-y-2 sm:col-span-6">
        <ResultadoForm estado={estado} />
        <button className="btn-primario" disabled={pendente}>{pendente ? "Criando…" : "Criar cliente e administrador"}</button>
      </div>
    </form>
  );
}

export function FormEditarCliente({ c }: { c: ContaCliente }) {
  const [estado, acao, pendente] = useFormulario(salvarCliente, undefined);
  return (
    <form onSubmit={acao} className="grid gap-4 sm:grid-cols-6">
      <input type="hidden" name="id" value={c.id} />
      <CamposConta c={c} />
      <div className="space-y-2 sm:col-span-6">
        <ResultadoForm estado={estado} />
        <button className="btn-primario" disabled={pendente}>Salvar dados</button>
      </div>
    </form>
  );
}

export function BotaoSituacao({ id, ativo }: { id: string; ativo: boolean }) {
  const [estado, acao, pendente] = useFormulario(alterarSituacaoCliente, undefined);
  return (
    <form onSubmit={acao} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="ativo" value={String(!ativo)} />
      <button className={ativo ? "btn-secundario text-red-700" : "btn-primario"} disabled={pendente}>
        {ativo ? "Suspender acesso do cliente" : "Reativar cliente"}
      </button>
      <ResultadoForm estado={estado} />
    </form>
  );
}

export function FormNovoAdministrador({ id }: { id: string }) {
  const [estado, acao, pendente] = useFormulario(adicionarAdministrador, undefined);
  return (
    <form onSubmit={acao} className="grid gap-3 sm:grid-cols-3">
      <input type="hidden" name="id" value={id} />
      <input name="admin_nome" placeholder="Nome" required className="campo" aria-label="Nome" />
      <input name="admin_email" type="email" placeholder="E-mail" required className="campo" aria-label="E-mail" />
      <button className="btn-secundario" disabled={pendente}>{pendente ? "Criando…" : "Adicionar administrador"}</button>
      <div className="sm:col-span-3"><ResultadoForm estado={estado} /></div>
    </form>
  );
}
