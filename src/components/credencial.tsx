import { data } from "@/lib/format";
import { mascararCpf } from "@/lib/cpf";
import { ROTULO_STATUS, type StatusFiliacao } from "@/lib/tipos";

export interface DadosCredencial {
  entidade: { nome: string; sigla?: string | null; logo?: string | null; cor_secundaria?: string | null };
  nome: string;
  numero: number;
  cpf: string;
  empresa?: string | null;
  validade?: string | null;
  status: StatusFiliacao;
  emitida: boolean;
  fotoUrl?: string | null;
  qrSvg: string;
}

export function estadoCredencial(d: { status: StatusFiliacao; validade?: string | null; emitida: boolean }) {
  const vencida = !!d.validade && d.validade < new Date().toISOString().slice(0, 10);
  if (!d.emitida) return { valida: false, rotulo: "Não emitida", vencida };
  if (vencida) return { valida: false, rotulo: "Vencida", vencida };
  return { valida: d.status === "ativo" || d.status === "aposentado", rotulo: ROTULO_STATUS[d.status], vencida };
}

/**
 * Modelo padrão da credencial do associado, no formato de cartão (85,6 × 54 mm, padrão CR80).
 * Na tela ocupa a largura disponível; na impressão sai no tamanho real, com linha de corte.
 * As medidas internas usam "cqw" (largura do cartão), então tudo escala junto.
 */
export function Credencial({ d }: { d: DadosCredencial }) {
  const e = estadoCredencial(d);
  return (
    <article
      aria-label="Credencial do associado"
      data-tema="claro"
      className="credencial mx-auto w-full max-w-md overflow-hidden rounded-[4cqw] bg-white text-slate-900 shadow-lg ring-1 ring-slate-200 [container-type:inline-size] [print-color-adjust:exact] print:rounded-[3mm] print:shadow-none print:ring-slate-400"
      style={{ aspectRatio: "85.6 / 54", ["--sec" as string]: d.entidade.cor_secundaria ?? "color-mix(in oklab, var(--marca) 45%, black)" }}
    >
      <div className="flex h-full flex-col">
        {d.entidade.logo ? (
          // Com logo: cabeçalho branco para o logo aparecer com as cores originais, faixa nas cores da entidade
          <>
            <header className="flex items-center justify-between gap-[3cqw] px-[4cqw] pb-[1.6cqw] pt-[2.4cqw]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={d.entidade.logo} alt={d.entidade.sigla ?? d.entidade.nome} className="h-[12.5cqw] w-auto max-w-[52cqw] object-contain object-left" />
              <div className="text-right leading-none">
                <p className="font-extrabold uppercase tracking-wide" style={{ fontSize: "4.2cqw", color: "var(--marca)" }}>Credencial</p>
                <p className="mt-[0.8cqw] font-semibold uppercase tracking-wider" style={{ fontSize: "2.3cqw", color: "var(--sec)" }}>do associado</p>
              </div>
            </header>
            <div aria-hidden className="flex flex-col">
              <span className="h-[1.4cqw]" style={{ background: "var(--marca)" }} />
              <span className="h-[0.7cqw]" style={{ background: "var(--sec)" }} />
            </div>
          </>
        ) : (
          <header className="flex items-center gap-[2.5cqw] bg-gradient-to-r from-marca-700 to-marca-900 px-[4cqw] py-[2.4cqw] text-white">
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate font-semibold" style={{ fontSize: "3.6cqw" }}>{d.entidade.sigla ?? d.entidade.nome}</p>
              {d.entidade.sigla && <p className="truncate opacity-80" style={{ fontSize: "2.3cqw" }}>{d.entidade.nome}</p>}
            </div>
            <p className="shrink-0 text-right font-bold uppercase tracking-wider" style={{ fontSize: "2.6cqw" }}>Credencial</p>
          </header>
        )}

        <div className="flex flex-1 gap-[3.5cqw] px-[4cqw] py-[3cqw]">
          {d.fotoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={d.fotoUrl} alt="Foto do associado" className="h-[30cqw] w-[22.5cqw] shrink-0 rounded-[1.5cqw] object-cover ring-1 ring-slate-300" />
          ) : (
            <div className="flex h-[30cqw] w-[22.5cqw] shrink-0 items-center justify-center rounded-[1.5cqw] bg-slate-100 text-center text-slate-500" style={{ fontSize: "2.4cqw" }}>
              Sem foto
            </div>
          )}
          <dl className="min-w-0 flex-1 leading-tight" style={{ fontSize: "2.4cqw" }}>
            <dt className="text-[color:var(--sec)] opacity-80">Nome</dt>
            <dd className="mb-[1.4cqw] font-semibold" style={{ fontSize: "3.5cqw" }}>{d.nome}</dd>
            <div className="flex gap-[4cqw]">
              <div><dt className="text-[color:var(--sec)] opacity-80">ID</dt><dd className="mb-[1.4cqw] font-mono font-semibold" style={{ fontSize: "3.1cqw" }}>{String(d.numero).padStart(6, "0")}</dd></div>
              <div><dt className="text-[color:var(--sec)] opacity-80">CPF</dt><dd className="mb-[1.4cqw] whitespace-nowrap font-mono" style={{ fontSize: "2.7cqw" }}>{mascararCpf(d.cpf)}</dd></div>
            </div>
            {d.empresa && (<><dt className="text-[color:var(--sec)] opacity-80">Empresa/Órgão</dt><dd className="mb-[1.4cqw] truncate" style={{ fontSize: "2.8cqw" }}>{d.empresa}</dd></>)}
            <dt className="text-[color:var(--sec)] opacity-80">Validade</dt>
            <dd className="font-semibold" style={{ fontSize: "3cqw" }}>{d.emitida ? data(d.validade) : "—"}</dd>
          </dl>
          <div className="flex w-[24cqw] shrink-0 flex-col items-center justify-between">
            <div className="aspect-square w-full" role="img" aria-label="QR Code de validação" dangerouslySetInnerHTML={{ __html: d.qrSvg }} />
            <p
              className={`w-full rounded-[1cqw] py-[0.8cqw] text-center font-bold ${e.valida ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}
              style={{ fontSize: "2.6cqw" }}
            >
              {e.rotulo}
            </p>
          </div>
        </div>
        <footer className="px-[4cqw] py-[1.2cqw] text-center text-white" style={{ fontSize: "1.9cqw", background: "var(--sec)" }}>
          Documento pessoal e intransferível. Valide pelo QR Code.
        </footer>
      </div>
    </article>
  );
}
