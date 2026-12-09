import { exigirAssociado } from "@/lib/auth";
import { caminho } from "@/lib/caminho";
import { dataHora } from "@/lib/format";
import { canalConfirmacao, celularConfirmado } from "@/lib/mensageria/estado";
import { telefoneMascarado } from "@/lib/mensageria/provedores";
import { ConfirmarCelular } from "./cliente";

export default async function Celular() {
  const { associado: a, entidade } = await exigirAssociado();
  const canal = await canalConfirmacao(entidade.id);
  return (
    <div className="cartao mx-auto max-w-md space-y-4">
      <h1 className="text-xl font-semibold">Confirmar meu celular</h1>
      {!a.telefone ? (
        <p className="text-sm">Você ainda não tem celular cadastrado. <a className="link" href={caminho("/portal/dados")}>Cadastrar em Meus dados</a>.</p>
      ) : celularConfirmado(a) ? (
        <p className="text-sm text-green-800">O celular {telefoneMascarado(a.telefone)} foi confirmado em {dataHora(a.telefone_confirmado_em!)}.</p>
      ) : !canal ? (
        <p className="text-sm text-slate-600">O sindicato ainda não ativou a confirmação do celular.</p>
      ) : (
        <>
          <p className="text-sm text-slate-600">
            Vamos enviar um código de 6 números para {telefoneMascarado(a.telefone)}. Se o número estiver errado,{" "}
            <a className="link" href={caminho("/portal/dados")}>corrija em Meus dados</a> antes.
          </p>
          <ConfirmarCelular meio={canal === "whatsapp" ? "WhatsApp" : "SMS"} />
        </>
      )}
    </div>
  );
}
