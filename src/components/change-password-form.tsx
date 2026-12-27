"use client";

import { useActionState } from "react";
import { changePasswordAction } from "@/actions/change-password";
import { Field, FormMessage, SubmitButton } from "./form";

export function ChangePasswordForm() {
  const [state, action] = useActionState(changePasswordAction, null);

  return (
    <form action={action}>
      <Field
        name="currentPassword"
        label="Contraseña actual"
        type="password"
        autoComplete="current-password"
        state={state}
      />
      <Field
        name="newPassword"
        label="Contraseña nueva"
        type="password"
        autoComplete="new-password"
        hint="Al menos 12 caracteres."
        state={state}
      />
      <Field
        name="confirmPassword"
        label="Repite la contraseña nueva"
        type="password"
        autoComplete="new-password"
        state={state}
      />
      <FormMessage state={state} />
      <SubmitButton>Cambiar contraseña</SubmitButton>
    </form>
  );
}
