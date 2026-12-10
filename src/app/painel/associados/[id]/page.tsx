import { BUCKET_FOTOS } from "@/lib/demo/modo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirEquipe } from "@/lib/auth";
import { brl, competencia, data, dataHora } from "@/lib/format";
import { ROTULO_STATUS, type Associado, type Empresa, type Mensalidade, type StatusFiliacao } from "@/lib/tipos";
import { Aviso, SeloMensalidade, SeloStatus, Titulo } from "@/components/ui";
import { FormAssociado } from "../form-associado";
import { FormFoto, FormNovoQr, FormStatus } from "./acoes-cliente";
import { qrValidacao } from "@/lib/qr";
import { caminho } from "@/lib/caminho";


export default async function DetalheAssociado({ params, searchParams }: PageProps<"/painel/associados/[id]">) {
  const { id } = await params;
  const { novo } = await searchParams;
  const { supabase, entidade, pode } = await exigirEquipe("associados.ver");

  const { data: a } = await supabase.from("associados").select("*").eq("id", id).maybeSingle();
  if (!a) notFound();
  const associado = a as Associado;

  // LGPD: registra quem visualizou o cadastro
  await supabase.rpc("registrar_acesso", {
    p_entidade: entidade.id, p_acao: "visualizacao", p_tabela: "associados", p_registro: id,
  });

  const verFin = pode("mensalidades.ver");
  const [{ data: empresas }, { data: historico }, mens, foto, qr] = await Promise.all([
    supabase.from("empresas").select("id, nome, cnpj").eq("entidade_id", entidade.id).order("nome"),
    supabase.from("historico_status").select("*").eq("associado_id", id).order("alterado_em", { ascending: false }),
    verFin
      ? supabase.from("mensalidades").select("*").eq("associado_id", id).order("competencia", { ascending: false }).limit(24)
      : Promise.resolve({ data: null }),
    associado.foto_path ? supabase.storage.from(BUCKET_FOTOS).createSignedUrl(associado.foto_path, 300) : Promise.resolve({ data: null }),
    qrValidacao(associado.carteirinha_token),
  ]);
  const hoje = new Date().toISOString().slice(0, 10);

  return (
    <>
      <Titulo acoes={<Link href="/painel/associados" className="btn-secundario">Voltar</Link>}>
        <span className="mr-3">{associado.nome}</span>
        <SeloStatus status={associado.status} />
      </Titulo>
      {novo && <div className="mb-4"><Aviso tipo="ok">Associado cadastrado com o ID {associado.numero}.</Aviso></div>}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <FormAssociado
            associado={associado}
            empresas={(empresas ?? []) as Empresa[]}
            somenteLeitura={!pode("associados.editar")}
            valorPadrao={Number(entidade.valor_mensalidade_padrao)}
          />
        </div>

        <aside className="space-y-6">
          <section className="cartao">
            <h2 className="mb-3 font-semibold">Credencial</h2>
            <div className="flex gap-4">
              {foto.data?.signedUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={foto.data.signedUrl} alt={`Foto de ${associado.nome}`} className="h-28 w-24 rounded object-cover" />
              ) : (
                <div className="flex h-28 w-24 items-center justify-center rounded bg-slate-100 text-xs text-slate-500">Sem foto</div>
              )}
              <dl className="text-sm">
                <dt className="text-slate-500">ID</dt><dd className="mb-1 font-medium">{associado.numero}</dd>
                <dt className="text-slate-500">Filiação</dt><dd className="mb-1">{data(associado.data_filiacao)}</dd>
                <dt className="text-slate-500">Validade</dt><dd>{data(associado.carteirinha_validade)}</dd>
              </dl>
            </div>
            <div className="mt-4 flex items-center gap-3">
              <div className="h-28 w-28 shrink-0 rounded bg-white p-1" role="img" aria-label="QR Code de validação" dangerouslySetInnerHTML={{ __html: qr.svg }} />
              <p className="text-sm text-slate-600">
                QR Code da credencial. Ao escanear, abre a página de validação.{" "}
                <a className="link" href={caminho(`/v/${associado.carteirinha_token}`)} target="_blank">Abrir validação</a>
              </p>
            </div>
            <Link href={`/painel/credenciais/${id}`} className="btn-primario mt-4 block text-center">Emitir ou imprimir credencial</Link>
            {pode("carteirinha.gerir") && (
              <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
                <FormFoto id={id} temFoto={!!associado.foto_path} />
                <FormNovoQr id={id} />
              </div>
            )}
          </section>

          <section className="cartao">
            <h2 className="mb-3 font-semibold">Situação de filiação</h2>
            {pode("situacao.alterar") ? (
              <FormStatus id={id} atual={associado.status} podeDesfiliar={pode("situacao.desfiliar")} />
            ) : (
              <p className="text-sm text-slate-600">Situação atual: <SeloStatus status={associado.status} /></p>
            )}
            <h3 className="mb-2 mt-5 text-sm font-semibold text-slate-700">Histórico</h3>
            <ol className="space-y-2 text-sm">
              {(historico ?? []).map((h) => (
                <li key={h.id} className="border-l-2 border-slate-200 pl-3">
                  <p>
                    {h.status_anterior ? `${ROTULO_STATUS[h.status_anterior as StatusFiliacao]} → ` : ""}
                    <strong>{ROTULO_STATUS[h.status_novo as StatusFiliacao]}</strong>
                  </p>
                  <p className="text-slate-500">{dataHora(h.alterado_em)}{h.motivo ? ` · ${h.motivo}` : ""}</p>
                </li>
              ))}
            </ol>
          </section>

          {mens.data && (
            <section className="cartao">
              <h2 className="mb-3 font-semibold">Mensalidades</h2>
              {associado.isento && <p className="mb-2 text-sm text-slate-600">Associado isento.</p>}
              <table className="tabela">
                <tbody>
                  {(mens.data as Mensalidade[]).map((m) => (
                    <tr key={m.id}>
                      <td>{competencia(m.competencia)}</td>
                      <td className="tabular-nums">{brl(m.valor)}</td>
                      <td><SeloMensalidade status={m.status} vencida={m.vencimento < hoje} /></td>
                    </tr>
                  ))}
                  {mens.data.length === 0 && <tr><td className="text-slate-500">Nenhuma mensalidade gerada.</td></tr>}
                </tbody>
              </table>
              <Link href={`/painel/mensalidades?associado=${id}`} className="link mt-2 inline-block text-sm">Ver no financeiro</Link>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
