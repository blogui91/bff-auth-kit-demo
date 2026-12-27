"use client";

import { useActionState } from "react";
import { signupAction } from "@/actions/signup";
import { CodeField, Field, FormMessage, SubmitButton } from "./form";

export function SignupForm() {
  const [state, action] = useActionState(signupAction, null);

  if (state?.step === "code") {
    return (
      <form action={action} key="code">
        <p>
          Si <strong>{state.values?.email}</strong> no tenía cuenta, le enviamos
          un código. Si ya tenía, le avisamos por correo.
        </p>
        <input type="hidden" name="email" value={state.values?.email} />
        <CodeField state={state} />
        <FormMessage state={state} />
        <SubmitButton>Confirmar correo</SubmitButton>
      </form>
    );
  }

  return (
    <form action={action} key="data">
      <Field name="name" label="Nombre" autoComplete="name" state={state} />
      <Field
        name="email"
        label="Correo"
        type="email"
        autoComplete="username"
        state={state}
      />
      <Field
        name="password"
        label="Contraseña"
        type="password"
        autoComplete="new-password"
        hint="Al menos 12 caracteres."
        state={state}
      />
      <FormMessage state={state} />
      <SubmitButton>Crear cuenta</SubmitButton>
    </form>
  );
}
