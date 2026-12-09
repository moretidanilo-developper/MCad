"use server";
import { revalidatePath } from "next/cache";
import { exigirAssociado } from "@/lib/auth";
import { somenteDigitos } from "@/lib/cpf";
import type { Resultado } from "@/lib/tipos";

export async function atualizarMeusDados(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase } = await exigirAssociado();
  const texto = (k: string) => String(form.get(k) ?? "").trim();
  const email = texto("email").toLowerCase();
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { erro: "E-mail inválido." };

  const dados: Record<string, string> = {
    email,
    telefone: somenteDigitos(texto("telefone")),
    cep: somenteDigitos(texto("cep")),
    logradouro: texto("logradouro"),
    numero_endereco: texto("numero_endereco"),
    complemento: texto("complemento"),
    bairro: texto("bairro"),
    cidade: texto("cidade"),
    uf: texto("uf"),
  };
  // Campos que passam por validação da secretaria
  for (const k of ["nome", "data_nascimento", "rg", "cargo", "matricula", "data_admissao", "base_territorial", "empresa_nome"]) {
    if (texto(k)) dados[k] = texto(k);
  }
  const { data, error } = await supabase.rpc("atualizar_meus_dados", { p_dados: dados });
  if (error) return { erro: "Não foi possível salvar. Tente novamente." };
  // Salvar os dados conta como resposta à campanha de recadastramento
  await supabase.rpc("confirmar_recadastramento");
  revalidatePath("/portal", "layout");
  return {
    ok: true,
    msg: data === "pendente"
      ? "Contatos e endereço atualizados. As mudanças em dados pessoais e profissionais vão para validação da secretaria."
      : "Dados atualizados. Obrigado!",
  };
}

export async function confirmarDados() {
  const { supabase } = await exigirAssociado();
  await supabase.rpc("confirmar_recadastramento");
  revalidatePath("/portal", "layout");
}

export async function aceitarTermo(form: FormData) {
  const { supabase } = await exigirAssociado();
  await supabase.rpc("aceitar_termo", { p_termo: String(form.get("termo")) });
  revalidatePath("/portal", "layout");
}

export async function pedirLgpd(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, associado } = await exigirAssociado();
  const tipo = String(form.get("tipo"));
  if (!["copia", "exclusao", "anonimizacao", "outro"].includes(tipo)) return { erro: "Escolha o tipo de pedido." };
  const { error } = await supabase.from("solicitacoes_titular").insert({
    entidade_id: associado.entidade_id,
    associado_id: associado.id,
    tipo,
    descricao: String(form.get("descricao") ?? "").trim() || null,
  });
  if (error) return { erro: "Não foi possível registrar o pedido." };
  revalidatePath("/portal/privacidade");
  return { ok: true, msg: "Pedido registrado. O sindicato vai responder pelo seu e-mail." };
}
