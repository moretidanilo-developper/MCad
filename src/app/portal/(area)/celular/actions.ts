"use server";
import { revalidatePath } from "next/cache";
import { exigirAssociado } from "@/lib/auth";
import { MODO_DEMO } from "@/lib/demo/modo";
import { createAdminClient } from "@/lib/supabase/admin";
import { enviarCodigoTelefone, type ConfigMensageria } from "@/lib/mensageria/enviar";
import { telefoneMascarado } from "@/lib/mensageria/provedores";
import type { Resultado } from "@/lib/tipos";

export async function pedirCodigo(): Promise<Resultado> {
  const { associado, entidade } = await exigirAssociado();
  const admin = createAdminClient();
  const { data: cred } = await admin.rpc("credenciais_mensageria", { p_entidade: entidade.id });
  const cfg = (Array.isArray(cred) ? cred[0] : cred) as ConfigMensageria | null;
  if (!cfg || cfg.canal === "desligado") return { erro: "O sindicato ainda não ativou a confirmação do celular." };
  if (!associado.telefone) return { erro: "Cadastre seu celular em Meus dados antes de confirmar." };

  const { data, error } = await admin.rpc("gerar_codigo_telefone", { p_associado: associado.id, p_canal: cfg.canal });
  if (error) return { erro: error.message };
  const gerado = (Array.isArray(data) ? data[0] : data) as { codigo: string; telefone: string };
  const meio = cfg.canal === "whatsapp" ? "WhatsApp" : "SMS";
  if (MODO_DEMO) return { ok: true, msg: `Demonstração: o código ${gerado.codigo} foi enviado por ${meio} para ${telefoneMascarado(gerado.telefone)}.` };
  try {
    await enviarCodigoTelefone(cfg, gerado.telefone, gerado.codigo, entidade.sigla ?? entidade.nome);
  } catch (e) {
    console.error("[mensageria]", entidade.id, (e as Error).message);
    return { erro: `Não foi possível enviar o código por ${meio}. Tente de novo em alguns minutos ou fale com o sindicato.` };
  }
  return { ok: true, msg: `Enviamos um código por ${meio} para ${telefoneMascarado(gerado.telefone)}. Ele vale por 10 minutos.` };
}

export async function confirmarCodigo(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase } = await exigirAssociado();
  const codigo = String(form.get("codigo") ?? "").replace(/\D/g, "");
  if (codigo.length !== 6) return { erro: "Digite os 6 números do código." };
  const { data, error } = await supabase.rpc("verificar_codigo_telefone", { p_codigo: codigo });
  if (error) return { erro: error.message };
  if (!data) return { erro: "Código incorreto. Confira e tente de novo." };
  revalidatePath("/portal", "layout");
  return { ok: true, msg: "Celular confirmado. Obrigado!" };
}
