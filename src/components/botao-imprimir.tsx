"use client";
export function BotaoImprimir({ rotulo = "Imprimir ou salvar PDF" }: { rotulo?: string }) {
  return <button type="button" className="btn-primario" onClick={() => window.print()}>{rotulo}</button>;
}
