"use client";
import { useFormulario } from "@/lib/use-formulario";
import { importarCsv } from "./actions";
import { Aviso } from "@/components/ui";

export function FormImportar({ podeAtualizar }: { podeAtualizar: boolean }) {
  const [estado, acao, pendente] = useFormulario(importarCsv, undefined);
  const total = (estado?.importados ?? 0) + (estado?.atualizados ?? 0);
  return (
    <div className="space-y-4">
      <form onSubmit={acao} className="cartao space-y-3">
        <input type="file" name="arquivo" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required className="block w-full text-sm" aria-label="Planilha (.xlsx ou .csv)" />
        {podeAtualizar && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="atualizar" defaultChecked className="mt-1" />
            <span>Atualizar quem já está cadastrado (pelo CPF). Células vazias mantêm o dado atual. CPF, RG e matrícula não são alterados.</span>
          </label>
        )}
        <button className="btn-primario" disabled={pendente}>{pendente ? "Processando… (pode levar alguns segundos)" : "Enviar planilha"}</button>
      </form>
      {estado?.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      {estado?.importados !== undefined && (
        <Aviso tipo={estado.erros?.length ? "info" : "ok"}>
          {total === 0 && !estado.erros?.length ? "Nenhuma linha para processar." : `${estado.importados} associado(s) incluído(s) e ${estado.atualizados ?? 0} atualizado(s).`}{" "}
          {estado.erros?.length ? `${estado.erros.length} linha(s) com problema:` : ""}
        </Aviso>
      )}
      {!!estado?.erros?.length && (
        <div className="cartao max-h-96 overflow-auto p-0">
          <table className="tabela">
            <thead><tr><th>Linha</th><th>Problema</th></tr></thead>
            <tbody>
              {estado.erros.map((e, i) => <tr key={i}><td className="tabular-nums">{e.linha || "—"}</td><td>{e.motivo}</td></tr>)}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
