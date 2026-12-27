"use client";

import { useActionState } from "react";
import { verifyMfaAction } from "@/actions/mfa";
import { CodeField, FormMessage, SubmitButton } from "./form";

export function MfaForm() {
  const [state, action] = useActionState(verifyMfaAction, null);

  return (
    <form action={action}>
      <CodeField state={state} />
      <FormMessage state={state} />
      <SubmitButton>Verificar</SubmitButton>
    </form>
  );
}
