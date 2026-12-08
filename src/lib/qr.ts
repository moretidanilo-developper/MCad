import "server-only";
import { headers } from "next/headers";
import QRCode from "qrcode";

export async function urlBase() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}

export async function qrValidacao(token: string) {
  const url = `${await urlBase()}/v/${token}`;
  return { url, svg: await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) };
}
