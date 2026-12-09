import type { Metadata } from "next";
import { exigirSuperadmin } from "@/lib/auth";
import { Titulo } from "@/components/ui";
import { FormNovoCliente } from "../../forms";

export const instant = false;
export const metadata: Metadata = { title: "Novo cliente" };

export default async function NovoCliente() {
  await exigirSuperadmin();
  return (
    <>
      <Titulo>Novo cliente</Titulo>
      <section className="cartao"><FormNovoCliente /></section>
    </>
  );
}
