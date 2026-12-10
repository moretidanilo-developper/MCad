"use client";
import { useEffect, useRef, useState, type ChangeEvent } from "react";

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

export async function fotoDeArquivo(arquivo: File) {
  const bmp = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
  try {
    return await prepararFoto(bmp, bmp.width, bmp.height);
  } finally {
    bmp.close();
  }
}


/** Botões "Tirar foto" (câmera do celular ou webcam) e "Escolher arquivo". Entrega a foto pronta (JPEG 3×4). */
export function CapturaFoto({ onFoto, onErro, desabilitado, temFoto, selfie }: {
  onFoto: (foto: Blob) => void;
  onErro: (msg: string) => void;
  desabilitado?: boolean;
  temFoto?: boolean;
  /** Câmera frontal (o próprio associado se fotografa) */
  selfie?: boolean;
}) {
  const [camera, setCamera] = useState(false);
  const arquivoRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  async function aoEscolher(e: ChangeEvent<HTMLInputElement>) {
    const arq = e.currentTarget.files?.[0];
    e.currentTarget.value = "";
    if (!arq) return;
    if (!arq.type.startsWith("image/")) return onErro("Escolha uma imagem (JPG, PNG ou WebP).");
    try {
      onFoto(await fotoDeArquivo(arq));
    } catch {
      onErro("Não foi possível abrir esta imagem. Tente JPG ou PNG.");
    }
  }

  function tirarFoto() {
    // No celular a câmera do aparelho abre direto; no computador, usamos a webcam
    const celular = window.matchMedia("(pointer: coarse)").matches;
    if (celular || !navigator.mediaDevices?.getUserMedia) cameraRef.current?.click();
    else setCamera(true);
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn-secundario" onClick={tirarFoto} disabled={desabilitado}>📷 Tirar foto</button>
        <button type="button" className="btn-secundario" onClick={() => arquivoRef.current?.click()} disabled={desabilitado}>
          {temFoto ? "Trocar arquivo" : "Escolher arquivo"}
        </button>
      </div>
      <input ref={cameraRef} type="file" accept="image/*" capture={selfie ? "user" : "environment"} className="sr-only" tabIndex={-1} aria-hidden onChange={aoEscolher} />
      <input ref={arquivoRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" className="sr-only" tabIndex={-1} aria-hidden onChange={aoEscolher} />
      {camera && <Webcam onFechar={() => setCamera(false)} onFoto={(b) => { setCamera(false); onFoto(b); }} />}
    </>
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

