"use client";

import { useActionState } from "react";
import { loginAction } from "@/actions/login";
import { Field, FormMessage, SubmitButton } from "./form";

export function LoginForm() {
  const [state, action] = useActionState(loginAction, null);

  return (
    <form action={action}>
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
        autoComplete="current-password"
        state={state}
      />
      <FormMessage state={state} />
      <SubmitButton>Entrar</SubmitButton>
    </form>
  );
}
