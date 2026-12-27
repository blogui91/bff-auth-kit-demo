"use server";

import { redirect } from "next/navigation";
import { requestPasswordReset, resetPassword } from "@/account-service";
import {
  type FormState,
  field,
  fieldErrorsOf,
  UNAVAILABLE,
} from "@/form-state";
import { emailSchema, resetPasswordSchema } from "@/schemas";

// Dos pasos: pedir el código y usarlo para poner una contraseña nueva.
export async function forgotPasswordAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  return formData.has("code") ? change(formData) : request(formData);
}

async function request(formData: FormData): Promise<FormState> {
  const values = { email: field(formData, "email") };
  const parsed = emailSchema.safeParse(values);

  if (!parsed.success) {
    return { fieldErrors: fieldErrorsOf(parsed.error), values };
  }

  const result = await requestPasswordReset(parsed.data.email);

  return result.kind === "code-sent"
    ? { step: "code", values: parsed.data }
    : { message: UNAVAILABLE, values };
}

async function change(formData: FormData): Promise<FormState> {
  const again = {
    step: "code",
    values: { email: field(formData, "email") },
  } as const;
  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) {
    return { ...again, fieldErrors: fieldErrorsOf(parsed.error) };
  }

  const { email, code, newPassword } = parsed.data;
  const result = await resetPassword(email, code, newPassword);

  switch (result.kind) {
    case "changed":
      return redirect("/login?notice=password-changed");
    case "invalid-code":
      return { ...again, message: "Código incorrecto o vencido." };
    case "unavailable":
      return { ...again, message: UNAVAILABLE };
  }
}
