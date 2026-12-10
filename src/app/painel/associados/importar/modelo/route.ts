import { exigirEquipe } from "@/lib/auth";
import { gerarModelo } from "@/lib/planilha";
import { CAMPOS_PLANILHA } from "@/lib/colunas-planilha";

export async function GET() {
  await exigirEquipe("associados.importar");
  const xlsx = await gerarModelo(CAMPOS_PLANILHA);
  return new Response(xlsx, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="modelo-importacao-associados.xlsx"',
    },
  });
}
