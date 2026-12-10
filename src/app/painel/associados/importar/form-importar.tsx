"use client";
import { useRef, useState, type FormEvent } from "react";
import { Aviso } from "@/components/ui";
import { cpfValido, somenteDigitos } from "@/lib/cpf";
import { normalizarCabecalho } from "@/lib/csv";
import { lerPlanilha } from "@/lib/ler-planilha";
import { concluirImportacao, conferirCabecalho, importarLote, type ResultadoLote } from "./actions";

const TAMANHO_LOTE = 250;
const MAX_LINHAS = 20000;

type Estado = ResultadoLote & { concluido: boolean };

export function FormImportar({ podeAtualizar }: { podeAtualizar: boolean }) {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [progresso, setProgresso] = useState<{ feito: number; total: number } | null>(null);
  const [nomeArquivo, setNomeArquivo] = useState<string | null>(null);
  const [arrastando, setArrastando] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const arquivo = fd.get("arquivo");
    const atualizar = fd.get("atualizar") === "on";
    setErro(null);
    setEstado(null);
    if (!(arquivo instanceof File) || arquivo.size === 0) {
      entrada.current?.click();
      return;
    }
    if (/\.xls$/i.test(arquivo.name))
      return setErro("Arquivo .xls (Excel antigo) não é aceito. Abra no Excel e use Salvar como > Pasta de Trabalho do Excel (.xlsx).");

    setProgresso({ feito: 0, total: 0 });
    try {
      let linhas: string[][];
      try {
        linhas = await lerPlanilha(arquivo);
      } catch {
        return setErro("Não foi possível ler o arquivo. Use .xlsx ou .csv.");
      }
      if (linhas.length < 2) return setErro("O arquivo não tem linhas de dados.");
      if (linhas.length > MAX_LINHAS + 1) return setErro(`Máximo de ${MAX_LINHAS.toLocaleString("pt-BR")} linhas por arquivo. Divida em partes.`);

      const cabecalho = linhas[0];
      const conferido = await conferirCabecalho(cabecalho, atualizar);
      if (conferido.erro) return setErro(conferido.erro);

      // CPF repetido em qualquer ponto da planilha é apontado aqui, antes de enviar
      const iCpf = cabecalho.map(normalizarCabecalho).indexOf("cpf");
      const total: Estado = { importados: 0, atualizados: 0, erros: [], concluido: false };
      const vistos = new Set<string>();
      const dados: [number, string[]][] = [];
      linhas.slice(1).forEach((l, i) => {
        const cpf = somenteDigitos(l[iCpf] ?? "").padStart(11, "0");
        if (cpfValido(cpf) && vistos.has(cpf)) total.erros.push({ linha: i + 2, motivo: "CPF repetido na planilha" });
        else {
          vistos.add(cpf);
          dados.push([i + 2, l]);
        }
      });

      setProgresso({ feito: 0, total: dados.length });
      for (let i = 0; i < dados.length; i += TAMANHO_LOTE) {
        const lote = dados.slice(i, i + TAMANHO_LOTE);
        let r: ResultadoLote;
        try {
          r = await importarLote({ cabecalho, linhas: lote, atualizar });
        } catch {
          r = { importados: 0, atualizados: 0, erros: [], erro: "falha de conexão" };
        }
        total.importados += r.importados;
        total.atualizados += r.atualizados;
        total.erros.push(...r.erros);
        if (r.erro) total.erros.push({ linha: lote[0][0], motivo: `Linhas ${lote[0][0]} a ${lote.at(-1)![0]} não processadas: ${r.erro}` });
        setProgresso({ feito: Math.min(i + TAMANHO_LOTE, dados.length), total: dados.length });
        setEstado({ ...total, erros: [...total.erros] });
      }
      total.erros.sort((a, b) => a.linha - b.linha);
      setEstado({ ...total, concluido: true });
      await concluirImportacao().catch(() => {});
    } finally {
      setProgresso(null);
    }
  }

  const pendente = progresso !== null;
  const processados = (estado?.importados ?? 0) + (estado?.atualizados ?? 0);
  return (
    <div className="space-y-4">
      <form onSubmit={enviar} className="cartao space-y-3">
        <label
          onDragOver={(e) => { e.preventDefault(); setArrastando(true); }}
          onDragLeave={() => setArrastando(false)}
          onDrop={(e) => {
            e.preventDefault();
            setArrastando(false);
            if (!entrada.current || !e.dataTransfer.files.length) return;
            entrada.current.files = e.dataTransfer.files;
            setNomeArquivo(e.dataTransfer.files[0].name);
          }}
          className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-8 text-center text-sm transition ${arrastando ? "border-marca-600 bg-marca-50" : "border-slate-300 hover:border-marca-600 hover:bg-slate-50"} ${pendente ? "pointer-events-none opacity-60" : ""}`}
        >
          <span className="btn-secundario">{nomeArquivo ? "Trocar arquivo" : "Escolher planilha no computador"}</span>
          <span className="text-slate-600">{nomeArquivo ? <>Arquivo escolhido: <strong>{nomeArquivo}</strong></> : "ou arraste o arquivo .xlsx ou .csv para cá"}</span>
          <input
            ref={entrada}
            type="file"
            name="arquivo"
            accept=".xlsx,.xls,.csv,application/vnd.ms-excel,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            disabled={pendente}
            onChange={(e) => { setNomeArquivo(e.currentTarget.files?.[0]?.name ?? null); setErro(null); setEstado(null); }}
          />
        </label>
        {podeAtualizar && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="atualizar" defaultChecked className="mt-1" disabled={pendente} />
            <span>Atualizar quem já está cadastrado (pelo CPF). Células vazias mantêm o dado atual. CPF, RG e matrícula não são alterados.</span>
          </label>
        )}
        <button className="btn-primario" disabled={pendente}>
          {!pendente ? "Enviar planilha" : progresso.total ? `Enviando… ${progresso.feito.toLocaleString("pt-BR")} de ${progresso.total.toLocaleString("pt-BR")} linhas` : "Lendo a planilha…"}
        </button>
        {pendente && progresso.total > 0 && (
          <div className="h-2 w-full overflow-hidden rounded bg-slate-200" role="progressbar" aria-valuemin={0} aria-valuemax={progresso.total} aria-valuenow={progresso.feito}>
            <div className="h-full bg-marca-600 transition-all" style={{ width: `${(100 * progresso.feito) / progresso.total}%` }} />
          </div>
        )}
        {pendente && <p className="text-xs text-slate-500">Não feche esta página até terminar.</p>}
      </form>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {estado?.concluido && (
        <Aviso tipo={estado.erros.length ? "info" : "ok"}>
          {processados === 0 && !estado.erros.length ? "Nenhuma linha para processar." : `${estado.importados} associado(s) incluído(s) e ${estado.atualizados} atualizado(s).`}{" "}
          {estado.erros.length ? `${estado.erros.length} linha(s) com problema:` : ""}
        </Aviso>
      )}
      {!!estado?.erros.length && (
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
