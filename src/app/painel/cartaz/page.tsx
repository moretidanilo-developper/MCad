import QRCode from "qrcode";
import { exigirEquipe } from "@/lib/auth";
import { aparenciaDe } from "@/lib/aparencia";
import { urlPublica } from "@/lib/qr";
import { BotaoImprimir } from "@/components/botao-imprimir";

/** Cartaz para imprimir: QR Code geral que leva ao portal para o associado atualizar os dados. */
export default async function Cartaz() {
  const { entidade } = await exigirEquipe("associados.ver");
  const url = await urlPublica(`/portal/entrar?e=${entidade.id}`);
  const nascimento = entidade.portal_acesso === "nascimento";
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  const { logo } = aparenciaDe(entidade);
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-semibold">Cartaz com QR Code</h1>
          <p className="text-sm text-slate-600">Imprima e deixe em locais de passagem. O associado lê o QR Code, entra com o CPF e {nascimento ? "a data de nascimento" : "o código enviado ao e-mail"}, confere os dados e gera a credencial. A forma de entrada é escolhida em Configurações.</p>
        </div>
        <BotaoImprimir rotulo="Imprimir cartaz" />
      </div>
      <article data-tema="claro" className="mx-auto flex max-w-[180mm] flex-col items-center rounded-xl border-2 border-slate-200 bg-white px-10 py-12 text-center text-slate-900 print:max-w-none print:border-0 print:p-0">
        {logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" className="mb-4 h-20 w-auto max-w-72 object-contain" />
        )}
        <p className="text-lg font-semibold uppercase tracking-wide" style={{ color: "var(--marca)" }}>{entidade.sigla ?? entidade.nome}</p>
        <h2 className="mt-4 text-4xl font-bold leading-tight">Gere sua credencial de associado</h2>
        <p className="mt-3 text-lg text-slate-700">Aponte a câmera do celular para o QR Code.</p>
        <div className="mt-8 w-72 max-w-full [&_svg]:h-auto [&_svg]:w-full" role="img" aria-label="QR Code para o portal do associado" dangerouslySetInnerHTML={{ __html: svg }} />
        <ol className="mt-8 space-y-2 text-left text-lg">
          <li><b>1.</b> Digite o seu CPF.</li>
          <li><b>2.</b> {nascimento ? "Informe sua data de nascimento." : "Informe o código que chega no seu e-mail."}</li>
          <li><b>3.</b> Confira seus dados, envie sua foto e gere a credencial.</li>
        </ol>
        <p className="mt-8 text-sm text-slate-600">Ou acesse: <span className="font-medium">{url.replace(/^https?:\/\//, "").replace(/\?.*$/, "")}</span></p>
      </article>
    </>
  );
}
