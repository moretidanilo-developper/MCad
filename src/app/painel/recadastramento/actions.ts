"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirEquipe } from "@/lib/auth";
import { enviarEmail, temSmtp } from "@/lib/email/enviar";
import { emailRecadastramento } from "@/lib/email/modelos";
import { data as fmtData } from "@/lib/format";
import { urlPublica } from "@/lib/qr";
import { STATUS_FILIACAO, type Resultado, type StatusFiliacao } from "@/lib/tipos";

export async function criarCampanha(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase, entidade } = await exigirEquipe("associados.editar");
  const titulo = String(form.get("titulo") ?? "").trim();
  if (titulo.length < 3) return { erro: "Dê um título à campanha." };
  const publico = form.getAll("publico").map(String).filter((s): s is StatusFiliacao => STATUS_FILIACAO.includes(s as StatusFiliacao));
  if (!publico.length) return { erro: "Escolha ao menos uma situação de associado." };
  const prazo = String(form.get("prazo") ?? "") || null;
  const { data, error } = await supabase.rpc("criar_campanha_recadastramento", {
    p_entidade: entidade.id, p_titulo: titulo, p_mensagem: String(form.get("mensagem") ?? ""), p_prazo: prazo, p_publico: publico,
  });
  if (error) return { erro: "Não foi possível criar a campanha." };
  revalidatePath("/painel/recadastramento");
  redirect(`/painel/recadastramento/${data}`);
}

export type ResultadoLote = { enviados: number; erros: number; restantes: number; erro?: string };

/** Envia o próximo lote de e-mails da campanha (chamado várias vezes pela tela até acabar). */
export async function enviarLote(campanhaId: string): Promise<ResultadoLote> {
  const { supabase, entidade } = await exigirEquipe("associados.editar");
  if (!(await temSmtp(entidade.id)))
    return { enviados: 0, erros: 0, restantes: -1, erro: "Configure o e-mail de envio (SMTP) em Configurações antes de disparar a campanha." };
  const { data: campanha } = await supabase.from("campanhas_recadastramento").select("titulo, mensagem, prazo").eq("id", campanhaId).single();
  const { data: lote, error } = await supabase.rpc("proximo_lote_campanha", { p_campanha: campanhaId, p_qtd: 25 });
  if (error || !campanha) return { enviados: 0, erros: 0, restantes: -1, erro: "Campanha não encontrada ou encerrada." };
  const lista = (lote ?? []) as { envio_id: number; email: string; nome: string }[];
  if (!lista.length) return { enviados: 0, erros: 0, restantes: 0 };

  const link = await urlPublica("/portal/entrar");
  const nomeEnt = entidade.sigla ?? entidade.nome;
  const resultados = [];
  for (const d of lista) {
    const envio = await enviarEmail(entidade.id, {
      para: d.email,
      ...emailRecadastramento({ entidade: nomeEnt, nome: d.nome, titulo: campanha.titulo, mensagem: campanha.mensagem, prazo: campanha.prazo ? fmtData(campanha.prazo) : null, link }),
    });
    resultados.push({ id: d.envio_id, ok: envio.ok, erro: envio.ok ? null : envio.detalhe ?? "Falha no envio" });
  }
  await supabase.rpc("registrar_envios_campanha", { p_campanha: campanhaId, p_resultados: resultados });
  const { data: resumo } = await supabase.rpc("resumo_campanhas", { p_entidade: entidade.id });
  const r = ((resumo ?? []) as { id: string; pendentes_envio: number }[]).find((x) => x.id === campanhaId);
  const ok = resultados.filter((x) => x.ok).length;
  return { enviados: ok, erros: resultados.length - ok, restantes: Number(r?.pendentes_envio ?? 0) };
}

export async function reenviarErros(form: FormData) {
  const { supabase } = await exigirEquipe("associados.editar");
  const id = String(form.get("id"));
  await supabase.rpc("reenviar_erros_campanha", { p_campanha: id });
  revalidatePath(`/painel/recadastramento/${id}`);
}

export async function encerrarCampanha(form: FormData) {
  const { supabase } = await exigirEquipe("associados.editar");
  const id = String(form.get("id"));
  await supabase.from("campanhas_recadastramento").update({ encerrada_em: new Date().toISOString() }).eq("id", id);
  revalidatePath("/painel/recadastramento", "layout");
}
