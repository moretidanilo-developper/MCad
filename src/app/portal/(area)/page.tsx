import { BUCKET_FOTOS } from "@/lib/demo/modo";
import { exigirAssociado } from "@/lib/auth";
import { qrValidacao } from "@/lib/qr";
import { caminho } from "@/lib/caminho";
import { campanhaPendente } from "@/lib/recadastramento";
import { canalConfirmacao, celularConfirmado } from "@/lib/mensageria/estado";
import { BotaoImprimir } from "@/components/botao-imprimir";
import { Credencial } from "@/components/credencial";


export default async function PaginaCredencial({ searchParams }: PageProps<"/portal">) {
  const { supabase, associado: a, entidade } = await exigirAssociado();
  const { emitida } = await searchParams;
  const [{ data: foto }, qr, { data: empresa }] = await Promise.all([
    a.foto_path ? supabase.storage.from(BUCKET_FOTOS).createSignedUrl(a.foto_path, 600) : Promise.resolve({ data: null }),
    qrValidacao(a.carteirinha_token),
    a.empresa_id ? supabase.from("empresas").select("nome").eq("id", a.empresa_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const [campanha, canal] = await Promise.all([campanhaPendente(supabase, a.id), canalConfirmacao(entidade.id)]);
  const pedirCelular = !!canal && !!a.telefone && !celularConfirmado(a);
  const vencida = !!a.carteirinha_validade && a.carteirinha_validade < new Date().toISOString().slice(0, 10);
  const precisaEmitir = !a.carteirinha_emitida_em || vencida || !a.foto_path;

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Credencial digital</h1>
      {emitida && <p className="mx-auto max-w-md rounded-lg border border-green-300 bg-green-50 p-3 text-sm text-green-800 print:hidden">Credencial emitida! Mostre esta tela ou imprima.</p>}
      {precisaEmitir && (
        <a href={caminho("/portal/emitir")} className="mx-auto block max-w-md rounded-lg border-2 border-marca-600 bg-white p-4 text-sm hover:bg-slate-50 print:hidden">
          <b>{vencida ? "Sua credencial venceu." : "Emita sua carteirinha."}</b> Confira seus dados, envie sua foto e pronto. <span className="link">Emitir agora →</span>
        </a>
      )}
      {campanha && (
        <a href={caminho("/portal/dados")} className="print:hidden mx-auto block max-w-md rounded-lg border-2 border-marca-600 bg-white p-4 text-sm hover:bg-slate-50">
          <b>{campanha.titulo}:</b> confira e atualize seus dados. É rápido. <span className="link">Conferir agora →</span>
        </a>
      )}
      {pedirCelular && (
        <a href={caminho("/portal/celular")} className="print:hidden mx-auto block max-w-md rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm hover:bg-amber-100">
          Confirme seu celular para receber avisos do sindicato por {canal === "whatsapp" ? "WhatsApp" : "SMS"}. <span className="link">Confirmar agora →</span>
        </a>
      )}
      <Credencial d={{
        entidade, nome: a.nome, numero: a.numero, cpf: a.cpf, empresa: empresa?.nome ?? null,
        validade: a.carteirinha_validade, status: a.status, emitida: !!a.carteirinha_emitida_em,
        fotoUrl: foto?.signedUrl ?? null, qrSvg: qr.svg,
      }} />
      <div className="mx-auto flex max-w-md justify-center gap-2 print:hidden">
        <BotaoImprimir />
        {!precisaEmitir && <a href={caminho("/portal/emitir")} className="btn-secundario">Atualizar foto ou renovar</a>}
      </div>
      {a.status === "inadimplente" && (
        <p className="text-center text-sm text-amber-800">Há mensalidades em atraso. Veja em <a className="link" href={caminho("/portal/financeiro")}>Mensalidades</a>.</p>
      )}
    </div>
  );
}
