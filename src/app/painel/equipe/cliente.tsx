"use client";
import { useFormulario } from "@/lib/use-formulario";
import { alterarUsuario, convidarUsuario, novaSenhaProvisoria } from "./actions";
import { ResultadoForm } from "@/components/resultado-form";

type PerfilOpcao = { id: string; nome: string; administrador: boolean };

export function FormConvite({ perfis }: { perfis: PerfilOpcao[] }) {
  const [estado, acao, pendente] = useFormulario(convidarUsuario, undefined);
  return (
    <form onSubmit={acao} className="grid gap-3 sm:grid-cols-4">
      <input name="nome" placeholder="Nome" required className="campo" aria-label="Nome" />
      <input name="email" type="email" placeholder="E-mail" required className="campo" aria-label="E-mail" />
      <select name="perfil_id" required className="campo" aria-label="Perfil de acesso" defaultValue="">
        <option value="" disabled>Perfil de acesso…</option>
        {perfis.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
      </select>
      <button className="btn-primario" disabled={pendente}>{pendente ? "Criando…" : "Criar usuário"}</button>
      <div className="sm:col-span-4"><ResultadoForm estado={estado} /></div>
    </form>
  );
}

export function SeletorPerfil({ id, atual, perfis, nome }: { id: string; atual: string; perfis: PerfilOpcao[]; nome: string }) {
  const [estado, acao, pendente] = useFormulario(alterarUsuario, undefined);
  return (
    <form onSubmit={acao} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <select
        name="perfil_id"
        defaultValue={atual}
        className="campo w-64 py-1"
        aria-label={`Perfil de ${nome}`}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        disabled={pendente}
      >
        {perfis.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
      </select>
      {estado?.erro && <span className="text-xs text-red-700">{estado.erro}</span>}
      {estado?.ok && <span className="text-xs text-green-700">Salvo</span>}
    </form>
  );
}

export function BotaoAtivo({ id, ativo }: { id: string; ativo: boolean }) {
  const [estado, acao, pendente] = useFormulario(alterarUsuario, undefined);
  return (
    <form onSubmit={acao} className="flex items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="ativo" value={String(!ativo)} />
      <button className="text-sm text-slate-600 hover:underline" disabled={pendente}>{ativo ? "Bloquear acesso" : "Reativar"}</button>
      {estado?.erro && <span className="text-xs text-red-700">{estado.erro}</span>}
    </form>
  );
}

export function BotaoNovaSenha({ id, nome }: { id: string; nome: string }) {
  const [estado, acao, pendente] = useFormulario(novaSenhaProvisoria, undefined);
  return (
    <form onSubmit={(e) => { if (!confirm(`Gerar nova senha provisória para ${nome}? A senha atual deixa de valer.`)) { e.preventDefault(); return; } acao(e); }} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      {!estado?.senha && <button className="text-sm text-slate-600 hover:underline" disabled={pendente}>Nova senha provisória</button>}
      {estado && <ResultadoForm estado={estado} />}
    </form>
  );
}
