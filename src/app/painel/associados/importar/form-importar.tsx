"use client";
import { useFormulario } from "@/lib/use-formulario";
import { importarCsv } from "./actions";
import { Aviso } from "@/components/ui";

export function FormImportar() {
  const [estado, acao, pendente] = useFormulario(importarCsv, undefined);
  return (
    <div className="space-y-4">
      <form onSubmit={acao} className="cartao space-y-3">
        <input type="file" name="arquivo" accept=".csv,text/csv" required className="block w-full text-sm" aria-label="Arquivo CSV" />
        <button className="btn-primario" disabled={pendente}>{pendente ? "Importando…" : "Importar"}</button>
      </form>
      {estado?.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      {estado?.importados !== undefined && (
        <Aviso tipo={estado.erros?.length ? "info" : "ok"}>
          {estado.importados} associado(s) importado(s). {estado.erros?.length ? `${estado.erros.length} linha(s) com problema:` : ""}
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
