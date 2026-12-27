import type { SessionEndReason } from "bff-auth-kit/next";

// Avisos del login (?notice=...). Los primeros los manda el proxy de la
// librería cuando cierra una sesión; los demás, las actions de esta app.
type Notice =
  | SessionEndReason
  | "logged-out"
  | "account-created"
  | "password-changed"
  | "password-change-expired"
  | "mfa-expired";

const MESSAGES: Record<Notice, string> = {
  idle: "Tu sesión se cerró por inactividad.",
  absolute: "Tu sesión llegó a su duración máxima.",
  expired: "Tu sesión venció.",
  invalid: "Por seguridad, tu sesión se cerró.",
  rejected: "Tu sesión se cerró desde el servicio.",
  "logged-out": "Cerraste sesión.",
  "account-created": "Tu cuenta está lista. Ya puedes entrar.",
  "password-changed": "Tu contraseña cambió. Entra con la nueva.",
  "password-change-expired":
    "El cambio de contraseña venció. Entra de nuevo para continuar.",
  "mfa-expired": "La verificación venció. Entra de nuevo para continuar.",
};

// Un valor desconocido no muestra nada: la URL la puede escribir cualquiera.
export function noticeMessage(value: string | string[] | undefined) {
  return typeof value === "string" && Object.hasOwn(MESSAGES, value)
    ? MESSAGES[value as Notice]
    : null;
}
