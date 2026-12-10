"use client";
import { useState, type ChangeEvent } from "react";
import { useFormulario } from "@/lib/use-formulario";
import { ResultadoForm } from "@/components/resultado-form";
import { TEMAS_PRONTOS, textoSobre, type Aparencia } from "@/lib/aparencia";
import { salvarAparencia } from "./actions";

/** Reduz a imagem no navegador (até 480×160) para guardar um logo leve. */
async function reduzirLogo(arquivo: File): Promise<string> {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const escala = Math.min(1, 480 / img.naturalWidth, 160 / img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * escala));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * escala));
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const png = canvas.toDataURL("image/png");
    return png.length <= 270000 ? png : canvas.toDataURL("image/webp", 0.9);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function FormAparencia({ atual, nome }: { atual: Aparencia; nome: string }) {
  const [estado, acao, pendente] = useFormulario(salvarAparencia, undefined);
  const [primaria, setPrimaria] = useState(atual.cor_primaria);
  const [cabecalho, setCabecalho] = useState(atual.cor_cabecalho);
  const [secundaria, setSecundaria] = useState(atual.cor_secundaria ?? "#0f172a");
  const [tema, setTema] = useState(atual.tema);
  const [logo, setLogo] = useState<string | null>(atual.logo);
  const [logoNovo, setLogoNovo] = useState("");
  const [removerLogo, setRemoverLogo] = useState(false);
  const [erroLogo, setErroLogo] = useState<string | null>(null);

  async function escolherLogo(e: ChangeEvent<HTMLInputElement>) {
    const arq = e.currentTarget.files?.[0];
    setErroLogo(null);
    if (!arq) return;
    if (!/^image\/(png|jpeg|webp)$/.test(arq.type)) return setErroLogo("Use uma imagem PNG, JPG ou WebP.");
    if (arq.size > 10 * 1024 * 1024) return setErroLogo("Imagem maior que 10 MB.");
    try {
      const d = await reduzirLogo(arq);
      if (d.length > 270000) return setErroLogo("Não foi possível reduzir o logo. Tente uma imagem mais simples.");
      setLogo(d);
      setLogoNovo(d);
      setRemoverLogo(false);
    } catch {
      setErroLogo("Não foi possível abrir a imagem.");
    }
  }

  const cabPrevia = tema === "escuro" && cabecalho.toLowerCase() === "#ffffff" ? "#1e293b" : cabecalho;
  return (
    <form onSubmit={acao} className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-5">
        <fieldset>
          <legend className="rotulo">Temas prontos</legend>
          <div className="flex flex-wrap gap-2">
            {TEMAS_PRONTOS.map((t) => (
              <button
                key={t.nome}
                type="button"
                onClick={() => { setPrimaria(t.cor_primaria); setCabecalho(t.cor_cabecalho); }}
                className="btn-secundario px-3 py-1.5 text-xs"
                aria-pressed={primaria === t.cor_primaria && cabecalho === t.cor_cabecalho}
              >
                <span className="flex h-4 w-6 overflow-hidden rounded border border-slate-300" aria-hidden>
                  <span className="w-1/2" style={{ background: t.cor_cabecalho }} />
                  <span className="w-1/2" style={{ background: t.cor_primaria }} />
                </span>
                {t.nome}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="rotulo">Cor principal (botões e links)</span>
            <span className="flex items-center gap-2">
              <input type="color" name="cor_primaria" value={primaria} onChange={(e) => setPrimaria(e.target.value)} className="h-10 w-14 cursor-pointer rounded border border-slate-300" />
              <code className="text-sm">{primaria}</code>
            </span>
          </label>
          <label className="block">
            <span className="rotulo">Cor do cabeçalho</span>
            <span className="flex items-center gap-2">
              <input type="color" name="cor_cabecalho" value={cabecalho} onChange={(e) => setCabecalho(e.target.value)} className="h-10 w-14 cursor-pointer rounded border border-slate-300" />
              <code className="text-sm">{cabecalho}</code>
            </span>
          </label>
          <label className="block">
            <span className="rotulo">Cor secundária (credencial)</span>
            <span className="flex items-center gap-2">
              <input type="color" name="cor_secundaria" value={secundaria} onChange={(e) => setSecundaria(e.target.value)} className="h-10 w-14 cursor-pointer rounded border border-slate-300" />
              <code className="text-sm">{secundaria}</code>
            </span>
          </label>
        </div>
        <fieldset>
          <legend className="rotulo">Tema</legend>
          <div className="flex gap-4 text-sm">
            {(["claro", "escuro"] as const).map((t) => (
              <label key={t} className="flex items-center gap-2">
                <input type="radio" name="tema" value={t} checked={tema === t} onChange={() => setTema(t)} />
                {t === "claro" ? "Claro" : "Escuro"}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <span className="rotulo">Logo da entidade</span>
          <div className="flex flex-wrap items-center gap-3">
            <label className="btn-secundario cursor-pointer">
              {logo ? "Trocar logo" : "Enviar logo"}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={escolherLogo} />
            </label>
            {logo && (
              <button type="button" className="text-sm text-red-700 underline-offset-2 hover:underline" onClick={() => { setLogo(null); setLogoNovo(""); setRemoverLogo(true); }}>
                Remover logo
              </button>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">PNG, JPG ou WebP. De preferência com fundo transparente. A imagem é reduzida automaticamente.</p>
          {erroLogo && <p className="mt-1 text-sm text-red-700">{erroLogo}</p>}
          <input type="hidden" name="logo" value={logoNovo} />
          <input type="hidden" name="remover_logo" value={removerLogo ? "1" : ""} />
        </div>
        <div className="space-y-2">
          <ResultadoForm estado={estado} />
          <button className="btn-primario" disabled={pendente}>{pendente ? "Salvando…" : "Salvar aparência"}</button>
        </div>
      </div>

      <div aria-label="Prévia" className="space-y-2">
        <span className="rotulo">Prévia</span>
        <div
          data-tema={tema}
          style={{ ["--marca" as string]: primaria }}
          className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50 text-slate-900"
        >
          <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3" style={{ background: cabPrevia, color: textoSobre(cabPrevia) }}>
            {logo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="Prévia do logo" className="h-10 w-auto max-w-40 object-contain" />
            )}
            <div>
              <p className="font-semibold">{nome}</p>
              <p className="text-xs opacity-75">Usuário · Administrador</p>
            </div>
          </div>
          <div className="space-y-3 p-4">
            <div className="cartao space-y-3">
              <p className="text-sm">Exemplo de cartão com <span className="link">um link</span>.</p>
              <div className="flex gap-2">
                <span className="btn-primario">Botão principal</span>
                <span className="btn-secundario">Secundário</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
