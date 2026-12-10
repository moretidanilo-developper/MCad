import { somenteDigitos } from "@/lib/cpf";
import { STATUS_FILIACAO, type StatusFiliacao } from "@/lib/tipos";

export type Filtros = { q?: string; status?: string; empresa?: string; cidade?: string; pagina?: string };

interface ConsultaFiltravel {
  eq(coluna: string, valor: string): this;
  ilike(coluna: string, padrao: string): this;
}

export function aplicarFiltros<T extends ConsultaFiltravel>(consulta: T, f: Filtros): T {
  const q = (f.q ?? "").trim();
  if (q) {
    const digitos = somenteDigitos(q);
    consulta = digitos.length === 11 ? consulta.eq("cpf", digitos)
      : /^\d{1,9}$/.test(q) ? consulta.eq("numero", String(Number(q))) // ID do associado
      : consulta.ilike("nome", `%${q}%`);
  }
  if (f.status && STATUS_FILIACAO.includes(f.status as StatusFiliacao)) consulta = consulta.eq("status", f.status);
  if (f.empresa) consulta = consulta.eq("empresa_id", f.empresa);
  if (f.cidade) consulta = consulta.ilike("cidade", `%${f.cidade}%`);
  return consulta;
}

