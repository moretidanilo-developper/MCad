export function somenteDigitos(v: string | null | undefined) {
  return (v ?? "").replace(/\D/g, "");
}

export function cpfValido(valor: string) {
  const cpf = somenteDigitos(valor);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const dv = (base: string, peso: number) => {
    let soma = 0;
    for (const d of base) soma += Number(d) * peso--;
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(cpf.slice(0, 9), 10) === Number(cpf[9]) && dv(cpf.slice(0, 10), 11) === Number(cpf[10]);
}

export function formatarCpf(cpf: string) {
  const d = somenteDigitos(cpf).padStart(11, "0");
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

/** Mostra só os 3 dígitos do meio, como recomendado para exibição pública. */
export function mascararCpf(cpf: string) {
  const d = somenteDigitos(cpf);
  return `***.${d.slice(3, 6)}.***-**`;
}
