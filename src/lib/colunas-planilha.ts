/** Campos da planilha de associados: os mesmos na exportação, no modelo e na importação. */
export const CAMPOS_PLANILHA: { titulo: string; obrigatorio?: string; formato: string; exemplo: string }[] = [
  { titulo: "Nome completo", obrigatorio: "Sim, para novos associados", formato: "Texto", exemplo: "Maria da Silva" },
  { titulo: "CPF", obrigatorio: "Sim", formato: "Com ou sem pontos e traço", exemplo: "123.456.789-09" },
  { titulo: "RG", formato: "Texto (não é alterado em atualizações)", exemplo: "12.345.678-9" },
  { titulo: "Data de nascimento", formato: "dd/mm/aaaa", exemplo: "15/03/1985" },
  { titulo: "E-mail", formato: "Texto", exemplo: "maria@email.com" },
  { titulo: "Celular", formato: "Com DDD", exemplo: "(11) 98888-7777" },
  { titulo: "CEP", formato: "Com ou sem traço", exemplo: "09715-000" },
  { titulo: "Endereço", formato: "Rua, avenida etc.", exemplo: "Rua das Flores" },
  { titulo: "Número", formato: "Texto", exemplo: "100" },
  { titulo: "Complemento", formato: "Texto", exemplo: "Apto 12" },
  { titulo: "Bairro", formato: "Texto", exemplo: "Centro" },
  { titulo: "Cidade", formato: "Texto", exemplo: "São Bernardo do Campo" },
  { titulo: "UF", formato: "Sigla com 2 letras", exemplo: "SP" },
  { titulo: "Empresa/Órgão", formato: "Nome igual ao já cadastrado; se não existir, é criado", exemplo: "Prefeitura Municipal" },
  { titulo: "Cargo", formato: "Texto", exemplo: "Soldadora" },
  { titulo: "Matrícula", formato: "Texto (não é alterada em atualizações)", exemplo: "12345" },
  { titulo: "Data de admissão", formato: "dd/mm/aaaa", exemplo: "10/01/2015" },
  { titulo: "Base territorial", formato: "Texto", exemplo: "ABC" },
  { titulo: "Situação", formato: "ativo, inadimplente, desfiliado ou aposentado (vazio = ativo)", exemplo: "ativo" },
  { titulo: "Data de filiação", formato: "dd/mm/aaaa", exemplo: "01/02/2015" },
  { titulo: "Mensalidade (R$)", formato: "Número, ex.: 35,00", exemplo: "35,00" },
  { titulo: "Isento", formato: "sim ou não (vazio = não)", exemplo: "não" },
];

export const COLUNAS_PLANILHA = CAMPOS_PLANILHA.map((c) => c.titulo);
