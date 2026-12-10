"use server";
import { revalidatePath } from "next/cache";
import { exigirAssociado } from "@/lib/auth";
import { BUCKET_FOTOS } from "@/lib/demo/modo";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Resultado } from "@/lib/tipos";

/** Foto do próprio associado (já recortada e reduzida no navegador). */
export async function enviarMinhaFoto(_: Resultado, form: FormData): Promise<Resultado> {
  const { associado } = await exigirAssociado();
  const foto = form.get("foto");
  if (!(foto instanceof File) || foto.size === 0) return { erro: "Tire ou escolha uma foto." };
  if (foto.size > 900 * 1024) return { erro: "A foto ficou grande demais. Tente de novo." };
  if (foto.type !== "image/jpeg") return { erro: "Formato de foto inválido." };
  // Gravada pelo servidor depois de conferir a sessão; o caminho é sempre o do próprio cadastro
  const admin = createAdminClient();
  const caminho = `${associado.entidade_id}/${associado.id}.jpg`;
  const { error } = await admin.storage.from(BUCKET_FOTOS).upload(caminho, foto, { upsert: true, contentType: "image/jpeg" });
  if (error) return { erro: "Não foi possível enviar a foto. Tente de novo." };
  const { error: e2 } = await admin.rpc("definir_minha_foto", { p_associado: associado.id, p_foto_path: caminho });
  if (e2) return { erro: "Não foi possível salvar a foto. Tente de novo." };
  revalidatePath("/portal", "layout");
  return { ok: true, msg: "Foto salva." };
}

export async function confirmarMeusDados(): Promise<Resultado> {
  const { supabase } = await exigirAssociado();
  const { error } = await supabase.rpc("confirmar_meus_dados");
  if (error) return { erro: "Não foi possível confirmar. Tente de novo." };
  await supabase.rpc("confirmar_recadastramento");
  revalidatePath("/portal", "layout");
  return { ok: true, msg: "Dados confirmados." };
}

export async function emitirMinhaCarteirinha(): Promise<Resultado> {
  const { supabase } = await exigirAssociado();
  const { error } = await supabase.rpc("emitir_minha_carteirinha");
  if (error) return { erro: error.message || "Não foi possível emitir a carteirinha." };
  revalidatePath("/portal", "layout");
  return { ok: true, msg: "Carteirinha emitida." };
}

/** "Está tudo certo": confirma os dados e já gera a carteirinha, num passo só. */
export async function confirmarEGerar(): Promise<Resultado> {
  const { supabase } = await exigirAssociado();
  const { error: e1 } = await supabase.rpc("confirmar_meus_dados");
  if (e1) return { erro: "Não foi possível confirmar os dados. Tente de novo." };
  await supabase.rpc("confirmar_recadastramento");
  const { error } = await supabase.rpc("emitir_minha_carteirinha");
  revalidatePath("/portal", "layout");
  if (error) return { erro: error.message || "Não foi possível gerar a carteirinha." };
  return { ok: true, msg: "Carteirinha gerada." };
}
