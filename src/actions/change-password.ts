"use server";

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import {
  type FormState,
  fieldErrorsOf,
  rateLimitMessage,
  UNAVAILABLE,
} from "@/form-state";
import { changePasswordSchema } from "@/schemas";

export async function changePasswordAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = changePasswordSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error) };

  const result = await auth.changePassword(
    parsed.data.currentPassword,
    parsed.data.newPassword,
  );

  switch (result.kind) {
    case "changed":
      return redirect("/login?notice=password-changed");
    case "expired":
      return redirect("/login?notice=password-change-expired");
    case "wrong-current-password":
      return { message: "La contraseña actual es incorrecta." };
    case "password-rejected":
      return { message: "La contraseña nueva debe ser distinta de la actual." };
    case "rate-limited":
      return { message: rateLimitMessage(result.retryAfterSeconds) };
    case "unavailable":
      return { message: UNAVAILABLE };
  }
}
