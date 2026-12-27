"use server";

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import {
  type FormState,
  field,
  fieldErrorsOf,
  rateLimitMessage,
  UNAVAILABLE,
} from "@/form-state";
import { loginSchema } from "@/schemas";

const REJECTED_MESSAGES: Record<string, string> = {
  "email-not-verified":
    "Falta confirmar tu correo. Regístrate de nuevo con él para recibir otro código.",
};

export async function loginAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  const values = { email: field(formData, "email") };

  if (!parsed.success) {
    return { fieldErrors: fieldErrorsOf(parsed.error), values };
  }

  // La librería llama al servicio y guarda las cookies. Aquí solo se decide a
  // dónde ir o qué mensaje mostrar.
  const result = await auth.login(parsed.data);

  switch (result.kind) {
    case "authenticated":
      return redirect("/dashboard");
    case "mfa-required":
      return redirect("/login/mfa");
    case "password-change-required":
      return redirect("/change-password");
    case "invalid-credentials":
      return { message: "Correo o contraseña incorrectos.", values };
    case "locked":
      return { message: "Tu cuenta está bloqueada temporalmente.", values };
    case "rejected":
      return {
        message:
          REJECTED_MESSAGES[result.reason] ??
          "No es posible entrar con esta cuenta.",
        values,
      };
    case "rate-limited":
      return { message: rateLimitMessage(result.retryAfterSeconds), values };
    case "unavailable":
      return { message: UNAVAILABLE, values };
  }
}
