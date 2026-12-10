"use client";
import { useState } from "react";
import Link from "next/link";
import type { Resultado } from "@/lib/tipos";
import { Aviso } from "./ui";

function SenhaProvisoria({ senha }: { senha: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
      <p className="font-medium">Senha provisória</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <code className="rounded bg-white px-3 py-1.5 font-mono text-base tracking-wider" data-senha-provisoria>{senha}</code>
        <button
          type="button"
          className="btn-secundario py-1"
          onClick={() => navigator.clipboard?.writeText(senha).then(() => setCopiado(true))}
        >
          {copiado ? "Copiada" : "Copiar"}
        </button>
      </div>
      <p className="mt-2">
        Anote ou copie agora: ela não aparece de novo. Repasse à pessoa por um canal seguro. No primeiro acesso, ela será obrigada a criar uma senha própria e configurar a verificação em duas etapas.
      </p>
    </div>
  );
}

export function ResultadoForm({ estado }: { estado: Resultado }) {
  if (!estado) return null;
  if (estado.erro) return <Aviso tipo="erro">{estado.erro}</Aviso>;
  return (
    <div className="space-y-2">
      {estado.msg && <Aviso tipo="ok">{estado.msg}</Aviso>}
      {estado.senha && <SenhaProvisoria senha={estado.senha} />}
      {estado.aviso && <Aviso>{estado.aviso}</Aviso>}
      {estado.cliente && <Link href={`/plataforma/clientes/${estado.cliente}`} className="btn-primario inline-block">Abrir o cliente</Link>}
    </div>
  );
}
