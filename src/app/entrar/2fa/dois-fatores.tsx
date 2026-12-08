"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Aviso, Campo } from "@/components/ui";

type Etapa =
  | { tipo: "carregando" }
  | { tipo: "cadastrar"; factorId: string; qr: string; segredo: string }
  | { tipo: "verificar"; factorId: string };

export function DoisFatores() {
  const ref = useRef<ReturnType<typeof createClient>>(null);
  const cliente = () => (ref.current ??= createClient());
  const router = useRouter();
  const [etapa, setEtapa] = useState<Etapa>({ tipo: "carregando" });
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    (async () => {
      const supabase = cliente();
      const { data: sessao } = await supabase.auth.getSession();
      if (!sessao.session) return router.replace("/entrar");
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.currentLevel === "aal2") return router.replace("/painel");

      const { data: fatores } = await supabase.auth.mfa.listFactors();
      const verificado = fatores?.totp.find((f) => f.status === "verified");
      if (verificado) return setEtapa({ tipo: "verificar", factorId: verificado.id });

      // Remove cadastros incompletos antes de criar um novo
      for (const f of fatores?.all ?? []) {
        if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Autenticador" });
      if (error || !data) return setErro("Não foi possível iniciar o cadastro do autenticador.");
      setEtapa({ tipo: "cadastrar", factorId: data.id, qr: data.totp.qr_code, segredo: data.totp.secret });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function confirmar(e: React.FormEvent) {
    e.preventDefault();
    if (etapa.tipo === "carregando") return;
    const supabase = cliente();
    setEnviando(true);
    setErro(undefined);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: etapa.factorId, code: codigo.trim() });
    setEnviando(false);
    if (error) return setErro("Código inválido. Confira o horário do celular e tente de novo.");
    router.replace("/painel");
    router.refresh();
  }

  if (etapa.tipo === "carregando") return erro ? <Aviso tipo="erro">{erro}</Aviso> : <p className="text-sm text-slate-500">Carregando…</p>;

  return (
    <form onSubmit={confirmar} className="space-y-4">
      {etapa.tipo === "cadastrar" && (
        <div className="cartao space-y-3 text-sm">
          <p>1. Instale um app autenticador (Google Authenticator, Microsoft Authenticator, Authy).</p>
          <p>2. Escaneie o código abaixo:</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={etapa.qr} alt="QR Code para o app autenticador" className="mx-auto h-44 w-44" />
          <p className="break-all text-xs text-slate-500">Ou digite a chave: <code>{etapa.segredo}</code></p>
          <p>3. Digite o código de 6 dígitos que aparece no app.</p>
        </div>
      )}
      <Campo rotulo="Código do autenticador">
        <input
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          className="campo text-center text-lg tracking-widest"
        />
      </Campo>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <button className="btn-primario w-full" disabled={enviando}>{enviando ? "Verificando…" : "Confirmar"}</button>
    </form>
  );
}
