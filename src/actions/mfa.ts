"use server";

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import {
  type FormState,
  field,
  rateLimitMessage,
  UNAVAILABLE,
} from "@/form-state";
import { loginCodeSchema } from "@/schemas";

export async function verifyMfaAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const code = loginCodeSchema.safeParse(field(formData, "code"));

  if (!code.success) {
    return {
      fieldErrors: {
        code: ["Escribe los 6 dígitos, o los 10 si es de recuperación."],
      },
    };
  }

  const result = await auth.verifyMfa(code.data);

  switch (result.kind) {
    case "authenticated":
      return redirect("/dashboard");
    case "password-change-required":
      return redirect("/change-password");
    // El reto venció o nunca existió: hay que empezar otra vez.
    case "no-challenge":
      return redirect("/login?notice=mfa-expired");
    case "invalid-code":
      return { message: "Código incorrecto o vencido." };
    case "rate-limited":
      return { message: rateLimitMessage(result.retryAfterSeconds) };
    case "unavailable":
      return { message: UNAVAILABLE };
  }
}
