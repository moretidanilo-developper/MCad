import type { ReactNode } from "react";
import type { StatusFiliacao, StatusMensalidade } from "@/lib/tipos";
import { ROTULO_STATUS } from "@/lib/tipos";

export function Campo({
  rotulo,
  children,
  ajuda,
  className = "",
}: {
  rotulo: string;
  children: ReactNode;
  ajuda?: string;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="rotulo">{rotulo}</span>
      {children}
      {ajuda && <span className="mt-1 block text-xs text-slate-500">{ajuda}</span>}
    </label>
  );
}

const coresStatus: Record<StatusFiliacao, string> = {
  ativo: "bg-green-100 text-green-800",
  inadimplente: "bg-amber-100 text-amber-800",
  desfiliado: "bg-slate-200 text-slate-700",
  aposentado: "bg-sky-100 text-sky-800",
};

export function SeloStatus({ status }: { status: StatusFiliacao }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${coresStatus[status]}`}>
      {ROTULO_STATUS[status]}
    </span>
  );
}

const coresMensalidade: Record<StatusMensalidade, string> = {
  aberta: "bg-amber-100 text-amber-800",
  paga: "bg-green-100 text-green-800",
  cancelada: "bg-slate-200 text-slate-600",
};

export function SeloMensalidade({ status, vencida }: { status: StatusMensalidade; vencida?: boolean }) {
  if (status === "aberta" && vencida)
    return <span className="inline-block whitespace-nowrap rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">Vencida</span>;
  const rotulo = { aberta: "Em aberto", paga: "Paga", cancelada: "Cancelada" }[status];
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${coresMensalidade[status]}`}>
      {rotulo}
    </span>
  );
}

export function Aviso({ tipo = "info", children }: { tipo?: "info" | "erro" | "ok"; children: ReactNode }) {
  const cor = {
    info: "border-sky-200 bg-sky-50 text-sky-900",
    erro: "border-red-200 bg-red-50 text-red-900",
    ok: "border-green-200 bg-green-50 text-green-900",
  }[tipo];
  return (
    <div role={tipo === "erro" ? "alert" : "status"} className={`rounded-md border px-4 py-3 text-sm ${cor}`}>
      {children}
    </div>
  );
}

export function Titulo({ children, acoes }: { children: ReactNode; acoes?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold text-slate-900">{children}</h1>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </div>
  );
}

export function Carregando() {
  return <div className="animate-pulse space-y-3" aria-busy="true"><div className="h-8 w-48 rounded bg-slate-200" /><div className="h-40 rounded bg-slate-200" /></div>;
}
