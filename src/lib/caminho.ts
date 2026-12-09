/**
 * O Mcad roda num subcaminho do domínio (ex.: mdeploy.com.br/mcad).
 * next/link, redirect() e router já somam o basePath sozinhos; use `caminho()`
 * em <a href>, <form action>, URLs absolutas (QR Code, e-mails) e redirects de route handlers.
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "/mcad";

export function caminho(p: string) {
  return `${BASE_PATH}${p}`;
}
