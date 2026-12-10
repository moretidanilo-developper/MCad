import type { CSSProperties } from "react";

export type Aparencia = { cor_primaria: string; cor_cabecalho: string; cor_secundaria: string | null; tema: "claro" | "escuro"; logo: string | null };

export const APARENCIA_PADRAO: Aparencia = { cor_primaria: "#1d4ed8", cor_cabecalho: "#ffffff", cor_secundaria: null, tema: "claro", logo: null };

/** Combinações prontas; o cliente pode ajustar as cores depois. */
export const TEMAS_PRONTOS: { nome: string; cor_primaria: string; cor_cabecalho: string }[] = [
  { nome: "Azul (padrão)", cor_primaria: "#1d4ed8", cor_cabecalho: "#ffffff" },
  { nome: "Azul-marinho", cor_primaria: "#1d4ed8", cor_cabecalho: "#172554" },
  { nome: "Verde", cor_primaria: "#15803d", cor_cabecalho: "#14532d" },
  { nome: "Vermelho", cor_primaria: "#b91c1c", cor_cabecalho: "#7f1d1d" },
  { nome: "Laranja", cor_primaria: "#c2410c", cor_cabecalho: "#ffffff" },
  { nome: "Roxo", cor_primaria: "#7e22ce", cor_cabecalho: "#3b0764" },
  { nome: "Grafite", cor_primaria: "#334155", cor_cabecalho: "#0f172a" },
];

export const corValida = (c: unknown): c is string => typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c);

/** Texto escuro ou claro, conforme o fundo (luminância relativa do WCAG). */
export function textoSobre(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#0f172a" : "#ffffff";
}

/** Lê os campos de aparência da entidade, com padrão para o que faltar. */
export function aparenciaDe(e: Partial<Aparencia> | null | undefined): Aparencia {
  return {
    cor_primaria: corValida(e?.cor_primaria) ? e.cor_primaria : APARENCIA_PADRAO.cor_primaria,
    cor_cabecalho: corValida(e?.cor_cabecalho) ? e.cor_cabecalho : APARENCIA_PADRAO.cor_cabecalho,
    cor_secundaria: corValida(e?.cor_secundaria) ? e.cor_secundaria : null,
    tema: e?.tema === "escuro" ? "escuro" : "claro",
    logo: typeof e?.logo === "string" && e.logo.startsWith("data:image/") ? e.logo : null,
  };
}

/** Atributos para o elemento que envolve a área do cliente (painel ou portal). */
export function atributosTema(e: Partial<Aparencia> | null | undefined) {
  const a = aparenciaDe(e);
  // No tema escuro, cabeçalho branco vira cinza-escuro para não ofuscar
  const cab = a.tema === "escuro" && a.cor_cabecalho.toLowerCase() === "#ffffff" ? "#1e293b" : a.cor_cabecalho;
  return {
    "data-tema": a.tema,
    style: { "--marca": a.cor_primaria, "--cabecalho": cab, "--cabecalho-texto": textoSobre(cab) } as CSSProperties,
  };
}
