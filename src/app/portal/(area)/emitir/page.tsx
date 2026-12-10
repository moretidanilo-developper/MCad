import { exigirAssociado } from "@/lib/auth";
import { BUCKET_FOTOS } from "@/lib/demo/modo";
import { cep as fmtCep, data, telefone } from "@/lib/format";
import { Etapas } from "./etapas";

export default async function EmitirCarteirinha() {
  const { supabase, associado: a } = await exigirAssociado();
  const [{ data: req }, { data: empresa }, foto] = await Promise.all([
    supabase.rpc("requisitos_minha_carteirinha"),
    a.empresa_id ? supabase.from("empresas").select("nome").eq("id", a.empresa_id).maybeSingle() : Promise.resolve({ data: null }),
    a.foto_path ? supabase.storage.from(BUCKET_FOTOS).createSignedUrl(a.foto_path, 600) : Promise.resolve({ data: null }),
  ]);
  const r = ((req as unknown[] | null)?.[0] ?? { situacao_ok: false, faltando: [], dados_ok: false, foto_ok: false }) as {
    situacao_ok: boolean; faltando: string[]; dados_ok: boolean; foto_ok: boolean;
  };
  const endereco = [a.logradouro, a.numero_endereco, a.complemento, a.bairro, a.cidade && `${a.cidade}/${a.uf ?? ""}`, a.cep && fmtCep(a.cep)]
    .filter(Boolean).join(", ");
  const resumo: [string, string][] = [
    ["Nome", a.nome],
    ["Data de nascimento", data(a.data_nascimento)],
    ["Celular", telefone(a.telefone) || "—"],
    ["E-mail", a.email ?? "—"],
    ["Endereço", endereco || "—"],
    ["Empresa/Órgão", empresa?.nome ?? "—"],
  ];
  return (
    <div className="mx-auto max-w-md space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Confira seus dados</h1>
        <p className="text-sm text-slate-600">Se precisar, atualize algum dado. Estando tudo certo, é só confirmar que a carteirinha é gerada.</p>
      </div>
      <Etapas requisitos={r} resumo={resumo} fotoUrl={(foto as { data: { signedUrl: string } | null }).data?.signedUrl ?? null} associado={a} empresa={empresa?.nome ?? null} />
    </div>
  );
}
