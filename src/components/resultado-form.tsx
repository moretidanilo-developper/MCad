"use client";
import type { Resultado } from "@/lib/tipos";
import { Aviso } from "./ui";

export function ResultadoForm({ estado }: { estado: Resultado }) {
  if (!estado) return null;
  if (estado.erro) return <Aviso tipo="erro">{estado.erro}</Aviso>;
  if (estado.msg) return <Aviso tipo="ok">{estado.msg}</Aviso>;
  return null;
}
