"use client";

import { useActionState } from "react";
import { forgotPasswordAction } from "@/actions/forgot-password";
import { CodeField, Field, FormMessage, SubmitButton } from "./form";

export function ForgotPasswordForm() {
  const [state, action] = useActionState(forgotPasswordAction, null);

  if (state?.step === "code") {
    return (
      <form action={action} key="code">
        <p>
          Si <strong>{state.values?.email}</strong> tiene cuenta, le enviamos un
          código.
        </p>
        <input type="hidden" name="email" value={state.values?.email} />
        <CodeField state={state} />
        <Field
          name="newPassword"
          label="Contraseña nueva"
          type="password"
          autoComplete="new-password"
          hint="Al menos 12 caracteres."
          state={state}
        />
        <FormMessage state={state} />
        <SubmitButton>Cambiar contraseña</SubmitButton>
      </form>
    );
  }

  return (
    <form action={action} key="email">
      <Field
        name="email"
        label="Correo"
        type="email"
        autoComplete="username"
        state={state}
      />
      <FormMessage state={state} />
      <SubmitButton>Enviar código</SubmitButton>
    </form>
  );
}
