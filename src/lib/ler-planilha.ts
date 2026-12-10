// Leitura de planilha que roda no navegador e no servidor (sem "server-only").
import { readSheet } from "read-excel-file/universal";
import { lerCsv } from "@/lib/csv";

const doisDigitos = (n: number) => String(n).padStart(2, "0");

/** Converte uma célula do Excel em texto (datas viram dd/mm/aaaa). */
export function celula(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return `${doisDigitos(v.getUTCDate())}/${doisDigitos(v.getUTCMonth() + 1)}/${v.getUTCFullYear()}`;
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(v).replace(".", ",");
  if (typeof v === "boolean") return v ? "sim" : "não";
  return String(v);
}

/** Lê .xlsx (aba "Associados" ou a primeira) ou .csv e devolve as linhas como texto. */
export async function lerPlanilha(arquivo: File): Promise<string[][]> {
  const ehXlsx = /\.xlsx$/i.test(arquivo.name) || arquivo.type.includes("spreadsheetml");
  if (!ehXlsx) return lerCsv(await arquivo.text());
  const buffer = await arquivo.arrayBuffer();
  // No modelo do Mcad os dados ficam na aba "Associados"; em outras planilhas, na primeira aba
  const dados = await readSheet(buffer, "Associados").catch(() => readSheet(buffer));
  return dados.map((l) => l.map(celula)).filter((l) => l.some((v) => v.trim() !== ""));
}
