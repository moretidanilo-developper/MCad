"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CapturaFoto } from "@/components/captura-foto";
import { ResultadoForm } from "@/components/resultado-form";
import type { Associado, Resultado } from "@/lib/tipos";
import { FormDados } from "../dados/form-dados";
import { confirmarEGerar, enviarMinhaFoto } from "./actions";

type Requisitos = { situacao_ok: boolean; faltando: string[]; dados_ok: boolean; foto_ok: boolean };

export function Etapas({ requisitos: r, resumo, fotoUrl, associado, empresa }: {
  requisitos: Requisitos; resumo: [string, string][]; fotoUrl: string | null; associado: Associado; empresa: string | null;
}) {
  const [estado, setEstado] = useState<Resultado>(undefined);
  const [pendente, iniciar] = useTransition();
  const completo = r.faltando.length === 0;
  const [editando, setEditando] = useState(!completo);
  const router = useRouter();
  const podeGerar = r.situacao_ok && completo && r.foto_ok;

  function enviarFoto(blob: Blob) {
    const fd = new FormData();
    fd.set("foto", new File([blob], "foto.jpg", { type: "image/jpeg" }));
    iniciar(async () => {
      const res: Resultado = await enviarMinhaFoto(undefined, fd).catch(() => ({ erro: "Falha de conexão. Tente de novo." }));
      setEstado(res);
      if (res?.ok) router.refresh();
    });
  }

  const pendencias = [
    ...(completo ? [] : [`preencher ${r.faltando.join(", ")}`]),
    ...(r.foto_ok ? [] : ["enviar uma foto atual (tirar na hora ou escolher do aparelho)"]),
  ];

  function gerar() {
    if (!podeGerar) {
      setEstado({ erro: `Ainda falta ${pendencias.join(" e ")}. Depois toque de novo em "Está tudo certo".` });
      if (!completo) { setEditando(true); setTimeout(() => document.getElementById("form-dados")?.scrollIntoView({ behavior: "smooth" }), 50); }
      else document.getElementById("bloco-foto")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    iniciar(async () => {
      const res: Resultado = await confirmarEGerar().catch(() => ({ erro: "Falha de conexão. Tente de novo." }));
      setEstado(res);
      if (res?.ok) router.push("/portal?emitida=1");
    });
  }

  if (!r.situacao_ok) {
    return (
      <p className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800">
        Sua situação no sindicato não permite gerar a carteirinha agora. Procure a secretaria.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {pendencias.length > 0 && (
        <div className="rounded-lg border-2 border-amber-400 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-semibold">Para gerar sua carteirinha, falta:</p>
          <ul className="mt-1 list-disc pl-5">{pendencias.map((p) => <li key={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</li>)}</ul>
        </div>
      )}
      <section className="cartao space-y-3">
        <h2 className="font-semibold">Seus dados</h2>
        {!completo && (
          <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
            Para gerar a carteirinha, complete: <b>{r.faltando.join(", ")}</b>.
          </p>
        )}
        <dl className="grid grid-cols-[auto,1fr] gap-x-3 gap-y-1 text-sm">
          {resumo.map(([k, v]) => (
            <div key={k} className="contents"><dt className="text-slate-500">{k}</dt><dd>{v}</dd></div>
          ))}
        </dl>
        {!editando && (
          <button type="button" className="btn-secundario w-full" onClick={() => setEditando(true)}>Atualizar algum dado</button>
        )}
      </section>

      {editando && (
        <div id="form-dados" className="space-y-2">
          <p className="text-sm font-medium">Corrija ou complete abaixo e toque em salvar no fim do formulário.</p>
          <FormDados a={associado} empresa={empresa} />
          {completo && <button type="button" className="link text-sm" onClick={() => setEditando(false)}>Fechar sem alterar</button>}
        </div>
      )}

      <section id="bloco-foto" className="cartao space-y-3">
        <h2 className="font-semibold">Sua foto</h2>
        <div className="flex items-start gap-4">
          {fotoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={fotoUrl} alt="Sua foto atual" className="h-32 w-24 rounded-md object-cover" />
          ) : (
            <div className="flex h-32 w-24 items-center justify-center rounded-md bg-slate-100 text-center text-xs text-slate-500">Sem foto</div>
          )}
          <p className="text-sm text-slate-600">
            {r.foto_ok
              ? "Foto atual. Pode trocar se quiser."
              : "A carteirinha precisa de uma foto atual: de frente, rosto inteiro visível, sem óculos escuros ou boné, com fundo claro."}
          </p>
        </div>
        <CapturaFoto selfie temFoto={!!fotoUrl} desabilitado={pendente} onFoto={enviarFoto} onErro={(erro) => setEstado({ erro })} />
      </section>

      <section className="cartao space-y-2 border-2 border-marca-600">
        <button type="button" className="btn-primario w-full py-3 text-base" disabled={pendente} onClick={gerar}>
          {pendente ? "Aguarde…" : "Está tudo certo, gerar minha carteirinha"}
        </button>
        <p className="text-xs text-slate-500">
          {podeGerar
            ? "Ao clicar, você confirma que os dados acima estão corretos."
            : "Conclua o que falta (aviso no alto da página) para a carteirinha ser gerada."}
        </p>
      </section>

      <ResultadoForm estado={estado} />
    </div>
  );
}
