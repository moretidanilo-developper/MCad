import { exigirEquipe } from "@/lib/auth";
import { gerarXlsx } from "@/lib/planilha";
import { COLUNAS_PLANILHA } from "@/lib/colunas-planilha";

export async function GET() {
  await exigirEquipe("associados.importar");
  const exemplo = ["Maria da Silva", "123.456.789-09", "12.345.678-9", "15/03/1985", "maria@email.com", "(11) 98888-7777", "09715-000",
    "Rua das Flores", "100", "Apto 12", "Centro", "São Bernardo do Campo", "SP", "Metalúrgica Exemplo Ltda", "Soldadora", "12345",
    "10/01/2015", "ABC", "ativo", "01/02/2015", "35,00", "não"];
  const xlsx = await gerarXlsx(COLUNAS_PLANILHA, [exemplo]);
  return new Response(xlsx, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="modelo-associados-mcad.xlsx"',
    },
  });
}
