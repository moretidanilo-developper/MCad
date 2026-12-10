"use client";
import { useEffect, useRef, useState, useTransition, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { useFormulario } from "@/lib/use-formulario";
import { alterarStatus, enviarFoto, renovarCarteirinha } from "../actions";
import { Campo } from "@/components/ui";
import { ResultadoForm } from "@/components/resultado-form";
import { ROTULO_STATUS, STATUS_FILIACAO, type Resultado, type StatusFiliacao } from "@/lib/tipos";

export function FormStatus({ id, atual, podeDesfiliar }: { id: string; atual: StatusFiliacao; podeDesfiliar: boolean }) {
  const [estado, acao, pendente] = useFormulario(alterarStatus, undefined);
  return (
    <form onSubmit={acao} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <Campo rotulo="Nova situação">
        <select name="status" defaultValue={atual} className="campo">
          {STATUS_FILIACAO.filter((s) => s !== "desfiliado" || podeDesfiliar).map((s) => (
            <option key={s} value={s}>{ROTULO_STATUS[s]}</option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Motivo *">
        <input name="motivo" required className="campo" placeholder="Ex.: pedido do associado, aposentadoria" />
      </Campo>
      {!podeDesfiliar && <p className="text-xs text-slate-500">Seu perfil não pode desfiliar. Peça a quem tem essa permissão.</p>}
      <ResultadoForm estado={estado} />
      <button className="btn-secundario w-full" disabled={pendente}>Alterar situação</button>
    </form>
  );
}

/** Recorta no centro em 3×4 e reduz para até 600×800 (JPEG), para a foto ficar leve. */
async function prepararFoto(origem: CanvasImageSource, largura: number, altura: number): Promise<Blob> {
  const alvo = 3 / 4;
  let sw = largura, sh = altura;
  if (sw / sh > alvo) sw = sh * alvo; else sh = sw / alvo;
  const sx = (largura - sw) / 2, sy = (altura - sh) / 2;
  const w = Math.min(600, Math.round(sw)), h = Math.round(w / alvo);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(origem, sx, sy, sw, sh, 0, 0, w, h);
  return new Promise((ok, falha) => canvas.toBlob((b) => (b ? ok(b) : falha(new Error("foto"))), "image/jpeg", 0.88));
}

async function fotoDeArquivo(arquivo: File) {
  const bmp = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
  try {
    return await prepararFoto(bmp, bmp.width, bmp.height);
  } finally {
    bmp.close();
  }
}

export function FormFoto({ id, temFoto }: { id: string; temFoto: boolean }) {
  const [estado, setEstado] = useState<Resultado>(undefined);
  const [pendente, iniciar] = useTransition();
  const [camera, setCamera] = useState(false);
  const [previa, setPrevia] = useState<string | null>(null);
  const arquivoRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  function enviar(blob: Blob) {
    setPrevia((p) => { if (p) URL.revokeObjectURL(p); return URL.createObjectURL(blob); });
    const fd = new FormData();
    fd.set("id", id);
    fd.set("foto", new File([blob], "foto.jpg", { type: "image/jpeg" }));
    iniciar(async () => {
      const r: Resultado = await enviarFoto(undefined, fd).catch(() => ({ erro: "Falha de conexão ao enviar a foto. Tente de novo." }));
      setEstado(r);
      if (r?.ok) router.refresh();
    });
  }

  async function aoEscolher(e: ChangeEvent<HTMLInputElement>) {
    const arq = e.currentTarget.files?.[0];
    e.currentTarget.value = "";
    if (!arq) return;
    if (!arq.type.startsWith("image/")) return setEstado({ erro: "Escolha uma imagem (JPG, PNG ou WebP)." });
    try {
      enviar(await fotoDeArquivo(arq));
    } catch {
      setEstado({ erro: "Não foi possível abrir esta imagem. Tente JPG ou PNG." });
    }
  }

  function tirarFoto() {
    setEstado(undefined);
    // No celular a câmera do aparelho abre direto; no computador, usamos a webcam
    const celular = window.matchMedia("(pointer: coarse)").matches;
    if (celular || !navigator.mediaDevices?.getUserMedia) cameraRef.current?.click();
    else setCamera(true);
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn-secundario" onClick={tirarFoto} disabled={pendente}>📷 Tirar foto</button>
        <button type="button" className="btn-secundario" onClick={() => arquivoRef.current?.click()} disabled={pendente}>
          {temFoto ? "Trocar arquivo" : "Escolher arquivo"}
        </button>
      </div>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={aoEscolher} />
      <input ref={arquivoRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" className="sr-only" tabIndex={-1} aria-hidden onChange={aoEscolher} />
      {pendente && (
        <p className="flex items-center gap-2 text-sm text-slate-600">
          {previa && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previa} alt="" className="h-12 w-9 rounded object-cover" />
          )}
          Enviando a foto…
        </p>
      )}
      <ResultadoForm estado={estado} />
      {camera && <Webcam onFechar={() => setCamera(false)} onFoto={(b) => { setCamera(false); enviar(b); }} />}
    </div>
  );
}

function Webcam({ onFechar, onFoto }: { onFechar: () => void; onFoto: (b: Blob) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let fluxo: MediaStream | null = null;
    let ativo = true;
    navigator.mediaDevices
      .getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false })
      .then((s) => {
        if (!ativo) return s.getTracks().forEach((t) => t.stop());
        fluxo = s;
        if (video.current) video.current.srcObject = s;
      })
      .catch(() => setErro("Não foi possível abrir a câmera. Verifique se o navegador tem permissão para usá-la."));
    return () => {
      ativo = false;
      fluxo?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function capturar() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    onFoto(await prepararFoto(v, v.videoWidth, v.videoHeight));
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Tirar foto" className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="cartao w-full max-w-md space-y-3">
        <p className="font-semibold">Tirar foto</p>
        {erro ? (
          <p className="text-sm text-red-700">{erro}</p>
        ) : (
          <div className="relative mx-auto aspect-[3/4] w-64 overflow-hidden rounded-md bg-black">
            <video ref={video} autoPlay playsInline muted className="h-full w-full object-cover" />
          </div>
        )}
        <p className="text-xs text-slate-500">Enquadre o rosto no centro, com fundo claro.</p>
        <div className="flex gap-2">
          {!erro && <button type="button" className="btn-primario flex-1" onClick={capturar}>Capturar</button>}
          <button type="button" className="btn-secundario flex-1" onClick={onFechar}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}

export function FormNovoQr({ id }: { id: string }) {
  const [estado, acao, pendente] = useFormulario(renovarCarteirinha, undefined);
  return (
    <form onSubmit={acao} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <ResultadoForm estado={estado} />
      <button className="btn-secundario w-full" disabled={pendente}>{pendente ? "Gerando…" : "Renovar validade e gerar novo QR"}</button>
      <p className="text-xs text-slate-500">O QR anterior deixa de valer.</p>
    </form>
  );
}
