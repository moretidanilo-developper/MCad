import "server-only";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { caminho } from "@/lib/caminho";

/** Endereço público completo, ex.: https://mdeploy.com.br/mcad/v/... */
export async function urlPublica(p: string) {
  const h = await headers();
  const origem = process.env.NEXT_PUBLIC_SITE_URL ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  return `${origem.replace(/\/$/, "")}${caminho(p)}`;
}

export async function qrValidacao(token: string) {
  const url = await urlPublica(`/v/${token}`);
  return { url, svg: await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) };
}
