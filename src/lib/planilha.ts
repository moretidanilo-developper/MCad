import "server-only";
import writeXlsxFile from "write-excel-file/universal";
export { lerPlanilha } from "@/lib/ler-planilha";

/** Gera um .xlsx simples com cabeçalho em negrito. */
export async function gerarXlsx(cabecalho: string[], linhas: (string | number | null | undefined)[][], aba = "Associados") {
  const dados = [
    cabecalho.map((t) => ({ value: t, fontWeight: "bold" as const })),
    ...linhas.map((l) => l.map((v) => ({ value: v === null || v === undefined || v === "" ? null : typeof v === "number" ? v : String(v), type: typeof v === "number" ? Number : String }))),
  ];
  return writeXlsxFile(dados as never, { sheet: aba, stickyRowsCount: 1, columns: cabecalho.map((c) => ({ width: Math.max(12, c.length + 4) })) } as never).toArrayBuffer();
}

/** Busca todas as linhas de uma consulta, de mil em mil (o Supabase devolve no máximo 1.000 por vez). */
export async function buscarTodos<T>(consulta: (de: number, ate: number) => PromiseLike<{ data: T[] | null }>): Promise<T[]> {
  const todos: T[] = [];
  for (let de = 0; ; de += 1000) {
    const { data } = await consulta(de, de + 999);
    todos.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return todos;
}
