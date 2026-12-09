"use client";
import { startTransition, useActionState, type FormEvent } from "react";

/**
 * Igual a useActionState, mas envia pelo onSubmit: o React não limpa os campos
 * do formulário depois do envio, então um erro de validação não apaga o que foi digitado.
 */
export function useFormulario<S>(fn: (s: Awaited<S>, f: FormData) => S | Promise<S>, inicial: Awaited<S>) {
  const [estado, acao, pendente] = useActionState(fn, inicial);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => acao(fd));
  };
  return [estado, onSubmit, pendente] as const;
}
