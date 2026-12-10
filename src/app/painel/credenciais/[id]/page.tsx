import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirEquipe } from "@/lib/auth";
import { BUCKET_FOTOS } from "@/lib/demo/modo";
import { qrValidacao, urlPublica } from "@/lib/qr";
import { somenteDigitos } from "@/lib/cpf";
import { Aviso, Titulo } from "@/components/ui";
import { BotaoImprimir } from "@/components/botao-imprimir";
import { Credencial, estadoCredencial } from "@/components/credencial";
import type { Associado } from "@/lib/tipos";
import { BotaoEmitir, CopiarLink } from "../cliente";

export default async function CredencialAssociado({ params }: PageProps<"/painel/credenciais/[id]">) {
  const { id } = await params;
  const { supabase, entidade, pode } = await exigirEquipe("associados.ver");
  const { data: row } = await supabase.from("associados").select("*").eq("id", id).maybeSingle();
  if (!row) notFound();
  const a = row as Associado;
  const [{ data: req }, { data: empresa }, foto, qr, link] = await Promise.all([
    supabase.rpc("requisitos_credencial", { p_associado: id }),
    a.empresa_id ? supabase.from("empresas").select("nome").eq("id", a.empresa_id).maybeSingle() : Promise.resolve({ data: null }),
    a.foto_path ? supabase.storage.from(BUCKET_FOTOS).createSignedUrl(a.foto_path, 600) : Promise.resolve({ data: null }),
    qrValidacao(a.carteirinha_token),
    urlPublica(`/portal/entrar?e=${entidade.id}`),
  ]);
  const r = ((req as unknown[] | null)?.[0] ?? { situacao_ok: false, faltando: [], foto_ok: false }) as { situacao_ok: boolean; faltando: string[]; foto_ok: boolean };
  const emitida = !!a.carteirinha_emitida_em;
  const est = estadoCredencial({ status: a.status, validade: a.carteirinha_validade, emitida });
  const pendencias = [
    ...(r.situacao_ok ? [] : ["A situação do associado não permite credencial (só ativo ou aposentado)."]),
    ...(r.faltando.length ? [`Cadastro incompleto: ${r.faltando.join(", ")}.`] : []),
    ...(r.foto_ok ? [] : ["Falta foto atual (dos últimos 12 meses)."]),
  ];
  const celular = somenteDigitos(a.telefone);
  const textoWhats = encodeURIComponent(`Olá, ${a.nome.split(" ")[0]}! Gere sua credencial de associado do ${entidade.sigla ?? entidade.nome}: entre com seu CPF e data de nascimento em ${link}`);

  return (
    <>
      <div className="print:hidden">
        <Titulo acoes={<Link href="/painel/credenciais" className="btn-secundario">Voltar</Link>}>Credencial de {a.nome}</Titulo>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-3">
          <Credencial d={{
            entidade, nome: a.nome, numero: a.numero, cpf: a.cpf, empresa: empresa?.nome ?? null,
            validade: a.carteirinha_validade, status: a.status, emitida,
            fotoUrl: (foto as { data: { signedUrl: string } | null }).data?.signedUrl ?? null, qrSvg: qr.svg,
          }} />
          {emitida && !est.vencida && <div className="flex justify-center print:hidden"><BotaoImprimir rotulo="Imprimir credencial" /></div>}
        </div>
        <aside className="space-y-4 print:hidden">
          <section className="cartao space-y-3">
            <h2 className="font-semibold">Emitir pela equipe</h2>
            {pendencias.length ? (
              <Aviso tipo="erro">
                <p className="font-medium">Antes de emitir:</p>
                <ul className="mt-1 list-disc pl-5">{pendencias.map((p) => <li key={p}>{p}</li>)}</ul>
                <Link href={`/painel/associados/${a.id}`} className="link mt-2 inline-block">Completar cadastro e foto →</Link>
              </Aviso>
            ) : (
              <p className="text-sm text-green-700">Cadastro completo e foto atual. Pode emitir.</p>
            )}
            {pode("carteirinha.gerir")
              ? <BotaoEmitir id={a.id} liberado={pendencias.length === 0} reemitir={emitida} />
              : <p className="text-sm text-slate-500">Seu perfil não permite emitir credenciais.</p>}
            {emitida && <p className="text-xs text-slate-500">Emitir de novo gera um QR Code novo e o anterior deixa de valer.</p>}
          </section>
          <section className="cartao space-y-3">
            <h2 className="font-semibold">Ou o próprio associado gera</h2>
            <p className="text-sm text-slate-600">Envie o link. Ele entra com CPF e data de nascimento, confere os dados, envia a foto e gera a credencial.</p>
            <div className="flex flex-wrap gap-2">
              <CopiarLink url={link} />
              {celular.length >= 10 && (
                <a className="btn-secundario" href={`https://wa.me/55${celular}?text=${textoWhats}`} target="_blank" rel="noopener noreferrer">Enviar por WhatsApp</a>
              )}
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}
