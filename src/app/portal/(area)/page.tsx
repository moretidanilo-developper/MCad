import { BUCKET_FOTOS } from "@/lib/demo/modo";
import { exigirAssociado } from "@/lib/auth";
import { data } from "@/lib/format";
import { qrValidacao } from "@/lib/qr";
import { ROTULO_STATUS } from "@/lib/tipos";
import { caminho } from "@/lib/caminho";
import { campanhaPendente } from "@/lib/recadastramento";
import { canalConfirmacao, celularConfirmado } from "@/lib/mensageria/estado";
import { BotaoImprimir } from "@/components/botao-imprimir";


export default async function Carteirinha({ searchParams }: PageProps<"/portal">) {
  const { supabase, associado: a, entidade } = await exigirAssociado();
  const { emitida } = await searchParams;
  const [{ data: foto }, qr] = await Promise.all([
    a.foto_path ? supabase.storage.from(BUCKET_FOTOS).createSignedUrl(a.foto_path, 600) : Promise.resolve({ data: null }),
    qrValidacao(a.carteirinha_token),
  ]);
  const [campanha, canal] = await Promise.all([campanhaPendente(supabase, a.id), canalConfirmacao(entidade.id)]);
  const pedirCelular = !!canal && !!a.telefone && !celularConfirmado(a);
  const vencida = !!a.carteirinha_validade && a.carteirinha_validade < new Date().toISOString().slice(0, 10);
  const valida = a.status === "ativo" && !vencida;
  const precisaEmitir = !a.carteirinha_emitida_em || vencida || !a.foto_path;

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Carteirinha digital</h1>
      {emitida && <p className="mx-auto max-w-md rounded-lg border border-green-300 bg-green-50 p-3 text-sm text-green-800 print:hidden">Carteirinha emitida! Mostre esta tela ou imprima.</p>}
      {precisaEmitir && (
        <a href={caminho("/portal/emitir")} className="mx-auto block max-w-md rounded-lg border-2 border-marca-600 bg-white p-4 text-sm hover:bg-slate-50 print:hidden">
          <b>{vencida ? "Sua carteirinha venceu." : "Emita sua carteirinha."}</b> Confira seus dados, envie sua foto e pronto. <span className="link">Emitir agora →</span>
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
      <article
        className="mx-auto max-w-md overflow-hidden rounded-2xl print:shadow-none [print-color-adjust:exact] bg-gradient-to-br from-marca-700 to-marca-900 text-white shadow-lg"
        aria-label="Carteirinha de associado"
      >
        <div className="flex items-center justify-between px-5 pt-4 text-sm">
          <span className="flex items-center gap-2 font-semibold">
            {entidade.logo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={entidade.logo} alt="" className="h-8 w-auto max-w-24 rounded bg-white p-0.5 object-contain" />
            )}
            {entidade.sigla ?? entidade.nome}
          </span>
          <span className="opacity-80">Carteira de associado</span>
        </div>
        <div className="flex gap-4 p-5">
          {foto?.signedUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={foto.signedUrl} alt="Sua foto" className="h-32 w-24 rounded-md object-cover ring-2 ring-white/40" />
          ) : (
            <div className="flex h-32 w-24 items-center justify-center rounded-md bg-white/10 p-2 text-center text-xs">Foto pendente</div>
          )}
          <dl className="min-w-0 space-y-1 text-sm">
            <dt className="text-xs opacity-70">Nome</dt><dd className="font-semibold leading-tight">{a.nome}</dd>
            <dt className="text-xs opacity-70">Nº de associado</dt><dd className="font-mono">{String(a.numero).padStart(6, "0")}</dd>
            <dt className="text-xs opacity-70">Validade</dt><dd>{data(a.carteirinha_validade)}</dd>
          </dl>
        </div>
        <div className="flex items-center justify-between bg-white px-5 py-4 text-slate-900">
          <div>
            <p className="text-xs text-slate-500">Situação</p>
            <p className={`text-lg font-bold ${valida ? "text-green-700" : "text-red-700"}`}>
              {vencida ? "Carteirinha vencida" : ROTULO_STATUS[a.status]}
            </p>
            <p className="mt-1 max-w-[11rem] text-xs text-slate-500">Mostre o QR Code para validar nos convênios.</p>
          </div>
          <div className="h-28 w-28" role="img" aria-label="QR Code de validação" dangerouslySetInnerHTML={{ __html: qr.svg }} />
        </div>
      </article>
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
