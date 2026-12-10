import Link from "next/link";
import { exigirEquipe } from "@/lib/auth";
import { Titulo } from "@/components/ui";
import { telefone } from "@/lib/format";
import { ROTULO_STATUS, type StatusFiliacao } from "@/lib/tipos";
import { FormConta, FormLigar, FormMensagem, FormTeste, BotaoStatus } from "./formularios";

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const STATUS_MODELO: Record<string, [string, string]> = {
  rascunho: ["Não enviada para aprovação", "bg-slate-100 text-slate-700"],
  em_analise: ["Em análise na Meta", "bg-amber-100 text-amber-800"],
  aprovado: ["Aprovada pela Meta", "bg-green-100 text-green-800"],
  rejeitado: ["Rejeitada pela Meta", "bg-red-100 text-red-800"],
};

export default async function Aniversarios({ searchParams }: PageProps<"/painel/aniversarios">) {
  const { supabase, entidade, pode } = await exigirEquipe("associados.ver");
  const { mes: mesTxt } = await searchParams;
  const hoje = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  const mes = Math.min(12, Math.max(1, Number(mesTxt) || hoje.getMonth() + 1));
  const podeConfigurar = pode("configuracoes.editar");

  const [{ data: cfg }, { data: lista }, { data: msg }] = await Promise.all([
    podeConfigurar ? supabase.from("config_aniversario").select("*").eq("entidade_id", entidade.id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.rpc("aniversariantes_do_mes", { p_entidade: entidade.id, p_mes: mes }),
    podeConfigurar ? supabase.from("config_mensageria").select("provedor, parametros").eq("entidade_id", entidade.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const pessoas = (lista ?? []) as { associado_id: string; nome: string; dia: number; telefone: string | null; status: StatusFiliacao; envio_status: string | null; envio_erro: string | null }[];
  const status = STATUS_MODELO[cfg?.modelo_status ?? "rascunho"];
  const mesmaContaMeta = msg?.provedor === "whatsapp_meta";
  const textoPadrao = `Olá, {nome}! O ${entidade.sigla ?? "sindicato"} deseja a você um feliz aniversário, com muita saúde, alegria e conquistas. Conte sempre com a gente!`;
  const diaHoje = hoje.getDate();

  return (
    <>
      <Titulo>Aniversariantes</Titulo>
      {podeConfigurar && (
        <div className="mb-6 grid gap-6 lg:grid-cols-2">
          <section className="cartao space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Mensagem automática por WhatsApp</h2>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${status[1]}`}>{status[0]}</span>
            </div>
            <p className="text-sm text-slate-600">
              Todo dia às 9h, o Mcad envia esta mensagem para os aniversariantes ativos e aposentados que têm celular. Use <code>{"{nome}"}</code> para o primeiro nome da pessoa.
              A Meta precisa aprovar o texto antes do primeiro envio, e de novo a cada alteração.
            </p>
            {cfg?.modelo_status === "rejeitado" && cfg.modelo_motivo && <p className="text-sm text-red-700">Motivo informado pela Meta: {cfg.modelo_motivo}</p>}
            <FormMensagem texto={cfg?.texto || textoPadrao} />
            {cfg?.modelo_status === "em_analise" && <BotaoStatus />}
            <div className="border-t border-slate-200 pt-4">
              <FormLigar ativo={!!cfg?.ativo} aprovado={cfg?.modelo_status === "aprovado"} />
            </div>
            {cfg?.modelo_status === "aprovado" && <div className="border-t border-slate-200 pt-4"><FormTeste /></div>}
          </section>
          <section className="cartao space-y-3">
            <h2 className="font-semibold">Conta do WhatsApp (Meta)</h2>
            <p className="text-sm text-slate-600">
              Use a conta do WhatsApp Business do sindicato na Meta. Os IDs ficam no WhatsApp Manager, em Configuração da API.
              Cada mensagem é cobrada pela Meta como Marketing, cerca de R$ 0,35.
              {mesmaContaMeta && " Se deixar o token em branco, o Mcad usa o mesmo token da confirmação do celular."}
            </p>
            <FormConta
              phone={cfg?.phone_number_id ?? (msg?.parametros as Record<string, string> | null)?.phone_number_id ?? ""}
              waba={cfg?.waba_id ?? ""}
              temToken={!!cfg?.token_secret_id}
            />
          </section>
        </div>
      )}

      <section className="cartao p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
          <h2 className="font-semibold">Aniversariantes de {MESES[mes - 1].toLowerCase()} ({pessoas.length})</h2>
          <nav className="flex flex-wrap gap-1 text-sm" aria-label="Mês">
            {MESES.map((m, i) => (
              <Link key={m} href={`/painel/aniversarios?mes=${i + 1}`} className={`rounded px-2 py-1 ${i + 1 === mes ? "bg-marca-600 text-white" : "hover:bg-slate-100"}`}>
                {m.slice(0, 3)}
              </Link>
            ))}
          </nav>
        </div>
        <div className="overflow-x-auto">
          <table className="tabela">
            <thead><tr><th>Dia</th><th>Nome</th><th>Celular</th><th>Situação</th><th>Mensagem deste ano</th></tr></thead>
            <tbody>
              {pessoas.map((p) => (
                <tr key={p.associado_id} className={mes === hoje.getMonth() + 1 && p.dia === diaHoje ? "bg-marca-50" : ""}>
                  <td className="tabular-nums">{String(p.dia).padStart(2, "0")}</td>
                  <td><Link href={`/painel/associados/${p.associado_id}`} className="link">{p.nome}</Link></td>
                  <td className="whitespace-nowrap tabular-nums">{telefone(p.telefone) || <span className="text-slate-400">sem celular</span>}</td>
                  <td>{ROTULO_STATUS[p.status]}</td>
                  <td className="text-sm">
                    {p.envio_status === "enviado" ? <span className="text-green-700">Enviada</span>
                      : p.envio_status === "erro" ? <span className="text-red-700" title={p.envio_erro ?? ""}>Falhou: {p.envio_erro}</span>
                      : <span className="text-slate-400">—</span>}
                  </td>
                </tr>
              ))}
              {pessoas.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-slate-500">Ninguém faz aniversário neste mês (ou falta a data de nascimento no cadastro).</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
