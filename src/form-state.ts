import type { z } from "zod";

// Lo que una action devuelve a su formulario. Nunca lleva contraseñas ni
// tokens; `values` solo repite lo que se puede volver a mostrar.
export type FormState = {
  readonly step?: "code";
  readonly message?: string;
  readonly fieldErrors?: Readonly<Record<string, string[] | undefined>>;
  readonly values?: Readonly<Record<string, string>>;
} | null;

export const UNAVAILABLE =
  "El servicio no responde. Inténtalo de nuevo en un momento.";

export function field(formData: FormData, name: string): string {
  const value = formData.get(name);

  return typeof value === "string" ? value : "";
}

export function fieldErrorsOf(error: z.ZodError): Record<string, string[]> {
  const errors: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const name = String(issue.path[0]);

    errors[name] = [...(errors[name] ?? []), issue.message];
  }

  return errors;
}

export function rateLimitMessage(seconds?: number): string {
  return seconds
    ? `Demasiados intentos. Espera ${seconds} segundos.`
    : "Demasiados intentos. Espera un momento.";
}
