"use server";
import { BUCKET_FOTOS } from "@/lib/demo/modo";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirEquipe } from "@/lib/auth";
import { cpfValido, somenteDigitos } from "@/lib/cpf";
import type { Resultado, StatusFiliacao } from "@/lib/tipos";

const vazio = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  return s === "" ? null : s;
};

function lerCadastro(form: FormData) {
  return {
    nome: String(form.get("nome") ?? "").trim(),
    cpf: somenteDigitos(String(form.get("cpf"))),
    rg: vazio(form.get("rg")),
    data_nascimento: vazio(form.get("data_nascimento")),
    email: vazio(form.get("email"))?.toLowerCase() ?? null,
    telefone: somenteDigitos(String(form.get("telefone"))) || null,
    cep: somenteDigitos(String(form.get("cep"))) || null,
    logradouro: vazio(form.get("logradouro")),
    numero_endereco: vazio(form.get("numero_endereco")),
    complemento: vazio(form.get("complemento")),
    bairro: vazio(form.get("bairro")),
    cidade: vazio(form.get("cidade")),
    uf: vazio(form.get("uf"))?.toUpperCase() ?? null,
    empresa_id: vazio(form.get("empresa_id")),
    cargo: vazio(form.get("cargo")),
    matricula: vazio(form.get("matricula")),
    data_admissao: vazio(form.get("data_admissao")),
    base_territorial: vazio(form.get("base_territorial")),
    valor_mensalidade: vazio(form.get("valor_mensalidade"))
      ? Number(String(form.get("valor_mensalidade")).replace(",", "."))
      : null,
    isento: form.get("isento") === "on",
  };
}

async function empresaPorNome(supabase: Awaited<ReturnType<typeof exigirEquipe>>["supabase"], entidadeId: string, nome: string | null) {
  if (!nome) return null;
  const { data: existente } = await supabase.from("empresas").select("id").eq("entidade_id", entidadeId).ilike("nome", nome).maybeSingle();
  if (existente) return existente.id as string;
  const { data } = await supabase.from("empresas").insert({ entidade_id: entidadeId, nome }).select("id").single();
  return (data?.id as string) ?? null;
}

export async function salvarAssociado(_: Resultado, form: FormData): Promise<Resultado> {
  const id = vazio(form.get("id"));
  const { supabase, entidade } = await exigirEquipe(id ? "associados.editar" : "associados.criar");
  const dados = lerCadastro(form);

  if (dados.nome.length < 3) return { erro: "Informe o nome completo." };
  if (!cpfValido(dados.cpf)) return { erro: "CPF inválido." };
  if (dados.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(dados.email)) return { erro: "E-mail inválido." };

  const novaEmpresa = vazio(form.get("empresa_nova"));
  if (!dados.empresa_id && novaEmpresa) dados.empresa_id = await empresaPorNome(supabase, entidade.id, novaEmpresa);

  if (id) {
    const { error } = await supabase.from("associados").update(dados).eq("id", id);
    if (error) return { erro: error.code === "23505" ? "Já existe associado com este CPF." : "Não foi possível salvar." };
    revalidatePath(`/painel/associados/${id}`);
    return { ok: true, msg: "Cadastro atualizado." };
  }

  const validade = new Date();
  validade.setMonth(validade.getMonth() + entidade.validade_carteirinha_meses);
  const { data, error } = await supabase
    .from("associados")
    .insert({ ...dados, entidade_id: entidade.id, carteirinha_validade: validade.toISOString().slice(0, 10) })
    .select("id")
    .single();
  if (error) return { erro: error.code === "23505" ? "Já existe associado com este CPF." : "Não foi possível salvar." };
  redirect(`/painel/associados/${data.id}?novo=1`);
}

export async function alterarStatus(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase } = await exigirEquipe("situacao.alterar");
  const id = String(form.get("id"));
  const { error } = await supabase.rpc("alterar_status", {
    p_associado: id,
    p_status: form.get("status") as StatusFiliacao,
    p_motivo: String(form.get("motivo") ?? ""),
  });
  if (error) return { erro: error.message };
  revalidatePath(`/painel/associados/${id}`);
  return { ok: true, msg: "Situação atualizada." };
}

export async function enviarFoto(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, entidade } = await exigirEquipe("carteirinha.gerir");
  const id = String(form.get("id"));
  const foto = form.get("foto");
  if (!(foto instanceof File) || foto.size === 0) return { erro: "Escolha uma foto." };
  if (foto.size > 900 * 1024) return { erro: "A foto ficou grande demais. Tente de novo." };
  if (!["image/jpeg", "image/png", "image/webp"].includes(foto.type)) return { erro: "Use JPG, PNG ou WEBP." };

  const ext = foto.type.split("/")[1].replace("jpeg", "jpg");
  const caminho = `${entidade.id}/${id}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET_FOTOS).upload(caminho, foto, { upsert: true, contentType: foto.type });
  if (error) return { erro: `Não foi possível enviar a foto (${error.message}).` };
  const { error: e2 } = await supabase.rpc("atualizar_carteirinha", { p_associado: id, p_foto_path: caminho, p_renovar: false });
  if (e2) return { erro: `A foto foi enviada, mas não foi ligada à carteirinha (${e2.message}).` };
  revalidatePath(`/painel/associados/${id}`);
  return { ok: true, msg: "Foto atualizada." };
}

export async function renovarCarteirinha(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase } = await exigirEquipe("carteirinha.gerir");
  const id = String(form.get("id"));
  const { error } = await supabase.rpc("atualizar_carteirinha", { p_associado: id, p_foto_path: null, p_renovar: true });
  if (error) return { erro: `Não foi possível gerar o novo QR (${error.message}).` };
  revalidatePath(`/painel/associados/${id}`);
  return { ok: true, msg: "Validade renovada e novo QR Code gerado." };
}
