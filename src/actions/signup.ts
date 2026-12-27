"use server";

import { redirect } from "next/navigation";
import { signUp, verifyEmail } from "@/account-service";
import {
  type FormState,
  field,
  fieldErrorsOf,
  UNAVAILABLE,
} from "@/form-state";
import { codeSchema, emailSchema, signupSchema } from "@/schemas";

// Un solo formulario con dos pasos: primero los datos y luego el código que
// llega al correo.
export async function signupAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  return formData.has("code") ? confirm(formData) : register(formData);
}

async function register(formData: FormData): Promise<FormState> {
  const parsed = signupSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) {
    return {
      fieldErrors: fieldErrorsOf(parsed.error),
      values: {
        name: field(formData, "name"),
        email: field(formData, "email"),
      },
    };
  }

  const { name, email, password } = parsed.data;
  const result = await signUp(name, email, password);

  return result.kind === "code-sent"
    ? { step: "code", values: { email } }
    : { message: UNAVAILABLE, values: { name, email } };
}

async function confirm(formData: FormData): Promise<FormState> {
  const email = emailSchema.safeParse({ email: field(formData, "email") });

  if (!email.success) return null;

  const again = { step: "code", values: email.data } as const;
  const code = codeSchema.safeParse(field(formData, "code"));

  if (!code.success) {
    return { ...again, fieldErrors: { code: ["El código tiene 6 dígitos."] } };
  }

  const result = await verifyEmail(email.data.email, code.data);

  switch (result.kind) {
    case "verified":
      return redirect("/login?notice=account-created");
    case "invalid-code":
      return { ...again, message: "Código incorrecto o vencido." };
    case "unavailable":
      return { ...again, message: UNAVAILABLE };
  }
}
