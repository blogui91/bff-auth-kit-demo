"use server";

import { redirect } from "next/navigation";
import { confirmMfaSetup, disableMfa, startMfaSetup } from "@/account-service";
import { auth } from "@/auth";
import {
  type FormState,
  field,
  fieldErrorsOf,
  UNAVAILABLE,
} from "@/form-state";
import { codeSchema, passwordSchema } from "@/schemas";

// El secreto y los códigos llegan al navegador porque el usuario debe verlos.
export type MfaSetupState = {
  readonly form?: FormState;
  readonly setup?: { readonly secret: string; readonly uri: string };
  readonly recoveryCodes?: readonly string[];
};

const PASSWORD_ERRORS = {
  "wrong-password": "La contraseña es incorrecta.",
  locked: "Demasiados intentos. Tu cuenta quedó bloqueada temporalmente.",
  unavailable: UNAVAILABLE,
};

async function requireAccessToken(): Promise<string> {
  return (await auth.getAccessToken()) ?? redirect("/login?notice=expired");
}

// Un solo formulario con dos pasos: la contraseña y el primer código.
export async function enableMfaAction(
  previous: MfaSetupState,
  formData: FormData,
): Promise<MfaSetupState> {
  const accessToken = await requireAccessToken();

  return previous.setup && formData.has("code")
    ? confirm(accessToken, previous.setup, formData)
    : start(accessToken, formData);
}

async function start(
  accessToken: string,
  formData: FormData,
): Promise<MfaSetupState> {
  const parsed = passwordSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) {
    return { form: { fieldErrors: fieldErrorsOf(parsed.error) } };
  }

  const result = await startMfaSetup(accessToken, parsed.data.password);

  switch (result.kind) {
    case "started":
      return { setup: { secret: result.secret, uri: result.uri } };
    case "already-enabled":
      return redirect("/security");
    case "no-session":
      return redirect("/login?notice=expired");
    default:
      return { form: { message: PASSWORD_ERRORS[result.kind] } };
  }
}

async function confirm(
  accessToken: string,
  setup: NonNullable<MfaSetupState["setup"]>,
  formData: FormData,
): Promise<MfaSetupState> {
  const code = codeSchema.safeParse(field(formData, "code"));

  if (!code.success) {
    const fieldErrors = { code: ["El código tiene 6 dígitos."] };

    return { setup, form: { fieldErrors } };
  }

  const result = await confirmMfaSetup(accessToken, code.data);

  switch (result.kind) {
    case "enabled":
      return { recoveryCodes: result.recoveryCodes };
    case "invalid-code":
      return { setup, form: { message: "Código incorrecto o vencido." } };
    // Pasó mucho tiempo o hubo muchos intentos: hace falta otro QR.
    case "expired":
      return { form: { message: "El QR venció. Empieza otra vez." } };
    case "no-session":
      return redirect("/login?notice=expired");
    case "unavailable":
      return { setup, form: { message: UNAVAILABLE } };
  }
}

export async function disableMfaAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const accessToken = await requireAccessToken();
  const parsed = passwordSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error) };

  const result = await disableMfa(accessToken, parsed.data.password);

  switch (result.kind) {
    case "disabled":
      return redirect("/security");
    case "no-session":
      return redirect("/login?notice=expired");
    default:
      return { message: PASSWORD_ERRORS[result.kind] };
  }
}
