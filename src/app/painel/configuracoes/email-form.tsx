"use client";
import { useFormulario } from "@/lib/use-formulario";
import { removerEmail, salvarEmail, testarEmail } from "./email-actions";
import { Campo } from "@/components/ui";
import { ResultadoForm } from "@/components/resultado-form";

export interface ConfigEmailTela {
  host: string; porta: number; seguranca: string; usuario: string | null;
  remetente_nome: string | null; remetente_email: string; tem_senha: boolean; testado_em: string | null;
}

export function FormEmail({ c }: { c: ConfigEmailTela | null }) {
  const [estado, acao, pendente] = useFormulario(salvarEmail, undefined);
  return (
    <form onSubmit={acao} className="grid gap-4 sm:grid-cols-6" autoComplete="off">
      <Campo rotulo="Servidor SMTP" className="sm:col-span-3"><input name="host" defaultValue={c?.host ?? ""} placeholder="smtp.seudominio.com.br" required className="campo" /></Campo>
      <Campo rotulo="Porta" className="sm:col-span-1"><input name="porta" type="number" defaultValue={c?.porta ?? 587} className="campo" /></Campo>
      <Campo rotulo="Segurança" className="sm:col-span-2">
        <select name="seguranca" defaultValue={c?.seguranca ?? "starttls"} className="campo">
          <option value="starttls">STARTTLS (porta 587)</option>
          <option value="ssl">SSL/TLS (porta 465)</option>
          <option value="nenhuma">Nenhuma</option>
        </select>
      </Campo>
      <Campo rotulo="Usuário" className="sm:col-span-3"><input name="usuario" defaultValue={c?.usuario ?? ""} className="campo" autoComplete="off" /></Campo>
      <Campo rotulo="Senha" className="sm:col-span-3" ajuda={c?.tem_senha ? "Já existe uma senha guardada. Deixe em branco para manter." : "Fica guardada criptografada e não aparece mais na tela."}>
        <input name="senha" type="password" className="campo" autoComplete="new-password" />
      </Campo>
      <Campo rotulo="Nome do remetente" className="sm:col-span-3"><input name="remetente_nome" defaultValue={c?.remetente_nome ?? ""} placeholder="Sindicato X" className="campo" /></Campo>
      <Campo rotulo="E-mail do remetente" className="sm:col-span-3"><input name="remetente_email" type="email" defaultValue={c?.remetente_email ?? ""} placeholder="nao-responda@seudominio.com.br" required className="campo" /></Campo>
      <div className="space-y-2 sm:col-span-6">
        <ResultadoForm estado={estado} />
        <button className="btn-primario" disabled={pendente}>{pendente ? "Salvando…" : "Salvar e-mail"}</button>
      </div>
    </form>
  );
}

export function FormTesteEmail({ sugestao }: { sugestao?: string }) {
  const [estado, acao, pendente] = useFormulario(testarEmail, undefined);
  return (
    <form onSubmit={acao} className="flex flex-wrap items-end gap-2">
      <Campo rotulo="Enviar teste para" className="w-72"><input name="para" type="email" defaultValue={sugestao} required className="campo" /></Campo>
      <button className="btn-secundario" disabled={pendente}>{pendente ? "Enviando…" : "Enviar teste"}</button>
      <div className="w-full"><ResultadoForm estado={estado} /></div>
    </form>
  );
}

export function BotaoRemoverEmail() {
  const [estado, acao, pendente] = useFormulario(removerEmail, undefined);
  return (
    <form onSubmit={acao} className="space-y-2">
      <button className="text-sm text-red-700 hover:underline" disabled={pendente}>Remover configuração de e-mail</button>
      <ResultadoForm estado={estado} />
    </form>
  );
}
