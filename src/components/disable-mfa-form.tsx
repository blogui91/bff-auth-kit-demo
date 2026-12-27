"use client";

import { useActionState } from "react";
import { disableMfaAction } from "@/actions/security";
import { Field, FormMessage, SubmitButton } from "./form";

export function DisableMfaForm() {
  const [state, action] = useActionState(disableMfaAction, null);

  return (
    <form action={action}>
      <Field
        name="password"
        label="Contraseña"
        type="password"
        autoComplete="current-password"
        hint="La pedimos para desactivarla."
        state={state}
      />
      <FormMessage state={state} />
      <SubmitButton>Desactivar</SubmitButton>
    </form>
  );
}
