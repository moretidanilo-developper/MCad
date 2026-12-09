"use client";
import { useFormulario } from "@/lib/use-formulario";
import { useState } from "react";
import { salvarPerfil } from "../actions";
import { Campo } from "@/components/ui";
import { ResultadoForm } from "@/components/resultado-form";
import { MODULOS, TODAS_PERMISSOES, type Permissao } from "@/lib/permissoes";

export interface DadosPerfil {
  id?: string;
  nome: string;
  descricao: string | null;
  administrador: boolean;
  permissoes: Permissao[];
}

export function FormPerfil({ perfil, podeAdmin, bloqueado }: { perfil: DadosPerfil; podeAdmin: boolean; bloqueado?: boolean }) {
  const [estado, acao, pendente] = useFormulario(salvarPerfil, undefined);
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set(perfil.permissoes));
  const [admin, setAdmin] = useState(perfil.administrador);

  const alternar = (p: string, ligar: boolean) => {
    const n = new Set(marcadas);
    if (ligar) n.add(p);
    else n.delete(p);
    // "ver" é pré-requisito das outras ações do módulo
    const [mod, ac] = p.split(".");
    if (ligar && ac !== "ver" && TODAS_PERMISSOES.includes(`${mod}.ver` as Permissao)) n.add(`${mod}.ver`);
    if (!ligar && ac === "ver") for (const x of [...n]) if (x.startsWith(`${mod}.`)) n.delete(x);
    setMarcadas(n);
  };
  const desabilitado = bloqueado || pendente || admin;

  return (
    <form onSubmit={acao} className="space-y-6">
      {perfil.id && <input type="hidden" name="id" value={perfil.id} />}
      <section className="cartao grid gap-4 sm:grid-cols-3">
        <Campo rotulo="Nome do perfil *">
          <input name="nome" defaultValue={perfil.nome} required className="campo" disabled={bloqueado} />
        </Campo>
        <Campo rotulo="Descrição" className="sm:col-span-2">
          <input name="descricao" defaultValue={perfil.descricao ?? ""} className="campo" disabled={bloqueado} />
        </Campo>
        <label className={`flex items-start gap-2 text-sm sm:col-span-3 ${!podeAdmin ? "opacity-60" : ""}`}>
          <input type="checkbox" name="administrador" checked={admin} onChange={(e) => setAdmin(e.target.checked)} disabled={!podeAdmin || bloqueado} className="mt-0.5" />
          <span>
            <strong>Administrador:</strong> acesso total, inclusive a novas áreas que forem criadas no futuro.
            {!podeAdmin && " Só administradores podem marcar esta opção."}
          </span>
        </label>
      </section>

      <section className="cartao overflow-x-auto p-0">
        <table className="tabela">
          <thead>
            <tr><th className="w-1/3">Área</th><th>Permissões</th></tr>
          </thead>
          <tbody>
            {MODULOS.map((m) => (
              <tr key={m.id} className="align-top">
                <td>
                  <p className="font-medium">{m.nome}</p>
                  <p className="text-xs text-slate-500">{m.descricao}</p>
                </td>
                <td>
                  <div className="flex flex-wrap gap-x-5 gap-y-2">
                    {m.acoes.map((a) => {
                      const chave = `${m.id}.${a.id}`;
                      return (
                        <label key={chave} className="flex items-center gap-1.5 text-sm">
                          <input
                            type="checkbox"
                            name="permissoes"
                            value={chave}
                            checked={admin || marcadas.has(chave)}
                            onChange={(e) => alternar(chave, e.target.checked)}
                            disabled={desabilitado}
                          />
                          {a.nome}
                        </label>
                      );
                    })}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {/* checkboxes desabilitadas não vão no formulário: reenvia as marcadas */}
      {desabilitado && !bloqueado && [...marcadas].map((p) => <input key={p} type="hidden" name="permissoes" value={p} />)}

      <ResultadoForm estado={estado} />
      {!bloqueado && (
        <button className="btn-primario" disabled={pendente}>{pendente ? "Salvando…" : perfil.id ? "Salvar perfil" : "Criar perfil"}</button>
      )}
    </form>
  );
}
