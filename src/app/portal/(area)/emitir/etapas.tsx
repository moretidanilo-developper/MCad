"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CapturaFoto } from "@/components/captura-foto";
import { ResultadoForm } from "@/components/resultado-form";
import type { Resultado } from "@/lib/tipos";
import { confirmarMeusDados, emitirMinhaCarteirinha, enviarMinhaFoto } from "./actions";

type Requisitos = { situacao_ok: boolean; faltando: string[]; dados_ok: boolean; foto_ok: boolean };

function Passo({ n, titulo, ok, children }: { n: number; titulo: string; ok: boolean; children: React.ReactNode }) {
  return (
    <section className="cartao space-y-3">
      <h2 className="flex items-center gap-2 font-semibold">
        <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs text-white ${ok ? "bg-green-600" : "bg-slate-400"}`} aria-hidden>
          {ok ? "✓" : n}
        </span>
        {titulo}
        {ok && <span className="sr-only">(concluído)</span>}
      </h2>
      {children}
    </section>
  );
}

export function Etapas({ requisitos: r, resumo, fotoUrl }: { requisitos: Requisitos; resumo: [string, string][]; fotoUrl: string | null }) {
  const [estado, setEstado] = useState<Resultado>(undefined);
  const [pendente, iniciar] = useTransition();
  const router = useRouter();
  const completo = r.faltando.length === 0;
  const tudoOk = r.situacao_ok && completo && r.dados_ok && r.foto_ok;

  const rodar = (fn: () => Promise<Resultado>, depois?: () => void) =>
    iniciar(async () => {
      const res: Resultado = await fn().catch(() => ({ erro: "Falha de conexão. Tente de novo." }));
      setEstado(res);
      if (res?.ok) { router.refresh(); depois?.(); }
    });

  function enviarFoto(blob: Blob) {
    const fd = new FormData();
    fd.set("foto", new File([blob], "foto.jpg", { type: "image/jpeg" }));
    rodar(() => enviarMinhaFoto(undefined, fd));
  }

  return (
    <div className="space-y-4">
      {!r.situacao_ok && (
        <p className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800">
          Sua situação no sindicato não permite emitir a carteirinha agora. Procure a secretaria.
        </p>
      )}

      <Passo n={1} titulo="Seus dados" ok={completo && r.dados_ok}>
        {!completo ? (
          <>
            <p className="text-sm text-slate-700">Faltam: <b>{r.faltando.join(", ")}</b>.</p>
            <Link href="/portal/dados" className="btn-primario w-full">Completar meus dados</Link>
          </>
        ) : (
          <>
            <dl className="grid grid-cols-[auto,1fr] gap-x-3 gap-y-1 text-sm">
              {resumo.map(([k, v]) => (
                <div key={k} className="contents"><dt className="text-slate-500">{k}</dt><dd>{v}</dd></div>
              ))}
            </dl>
            {r.dados_ok ? (
              <p className="text-sm text-green-700">Dados confirmados. <Link href="/portal/dados" className="link">Corrigir algo</Link></p>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="btn-primario" disabled={pendente} onClick={() => rodar(confirmarMeusDados)}>Estão corretos</button>
                <Link href="/portal/dados" className="btn-secundario">Corrigir</Link>
              </div>
            )}
          </>
        )}
      </Passo>

      <Passo n={2} titulo="Sua foto" ok={r.foto_ok}>
        <div className="flex items-start gap-4">
          {fotoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={fotoUrl} alt="Sua foto atual" className="h-32 w-24 rounded-md object-cover" />
          ) : (
            <div className="flex h-32 w-24 items-center justify-center rounded-md bg-slate-100 text-center text-xs text-slate-500">Sem foto</div>
          )}
          <p className="text-sm text-slate-600">
            {r.foto_ok ? "Foto atual. Pode trocar se quiser." : "Envie uma foto atual: de frente, rosto inteiro visível, sem óculos escuros ou boné, com fundo claro."}
          </p>
        </div>
        <CapturaFoto selfie temFoto={!!fotoUrl} desabilitado={pendente} onFoto={enviarFoto} onErro={(erro) => setEstado({ erro })} />
      </Passo>

      <Passo n={3} titulo="Emitir" ok={false}>
        <p className="text-sm text-slate-600">A carteirinha fica no seu celular, com QR Code para validação, e pode ser impressa.</p>
        <button
          type="button"
          className="btn-primario w-full"
          disabled={!tudoOk || pendente}
          onClick={() => rodar(emitirMinhaCarteirinha, () => router.push("/portal?emitida=1"))}
        >
          {pendente ? "Aguarde…" : "Emitir minha carteirinha"}
        </button>
        {!tudoOk && <p className="text-xs text-slate-500">Conclua os passos acima para liberar a emissão.</p>}
      </Passo>

      {pendente && <p className="text-sm text-slate-600">Aguarde…</p>}
      <ResultadoForm estado={estado} />
    </div>
  );
}
