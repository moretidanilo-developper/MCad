import "server-only";
import { readSheet } from "read-excel-file/universal";
import writeXlsxFile from "write-excel-file/universal";
import { lerCsv } from "@/lib/csv";

const doisDigitos = (n: number) => String(n).padStart(2, "0");

/** Converte uma célula do Excel em texto (datas viram dd/mm/aaaa). */
function celula(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return `${doisDigitos(v.getUTCDate())}/${doisDigitos(v.getUTCMonth() + 1)}/${v.getUTCFullYear()}`;
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(v).replace(".", ",");
  if (typeof v === "boolean") return v ? "sim" : "não";
  return String(v);
}

/** Lê .xlsx (primeira aba) ou .csv e devolve as linhas como texto. */
export async function lerPlanilha(arquivo: File): Promise<string[][]> {
  const ehXlsx = /\.xlsx$/i.test(arquivo.name) || arquivo.type.includes("spreadsheetml");
  if (!ehXlsx) return lerCsv(await arquivo.text());
  const dados = await readSheet(await arquivo.arrayBuffer());
  return dados.map((l) => l.map(celula)).filter((l) => l.some((v) => v.trim() !== ""));
}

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
