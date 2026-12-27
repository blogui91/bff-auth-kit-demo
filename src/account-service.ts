import "server-only";

import { AuthServiceError, unexpectedStatus } from "bff-auth-kit/core";
import { http } from "./service-http";

// Registro y recuperación de contraseña. La librería no los incluye porque no
// tocan la sesión: son llamadas normales al servicio.

type Unavailable = { readonly kind: "unavailable" };

// Si el servicio no responde se avisa en la pantalla; otro error es un bug.
async function orUnavailable<T>(work: () => Promise<T>) {
  try {
    return await work();
  } catch (error) {
    if (!(error instanceof AuthServiceError)) throw error;

    console.error(`[account] ${error.name}: ${error.message}`);

    return { kind: "unavailable" } satisfies Unavailable;
  }
}

export function signUp(name: string, email: string, password: string) {
  return orUnavailable(async () => {
    const response = await http.send("POST", "/signup", {
      body: { name, email, password },
    });

    if (!response.ok) throw unexpectedStatus(response);

    return { kind: "code-sent" } as const;
  });
}

export function verifyEmail(email: string, code: string) {
  return orUnavailable(async () => {
    const response = await http.send("POST", "/signup/verify", {
      body: { email, code },
    });

    if (response.status === 400) return { kind: "invalid-code" } as const;
    if (!response.ok) throw unexpectedStatus(response);

    return { kind: "verified" } as const;
  });
}

export function requestPasswordReset(email: string) {
  return orUnavailable(async () => {
    const response = await http.send("POST", "/password/forgot", {
      body: { email },
    });

    if (!response.ok) throw unexpectedStatus(response);

    return { kind: "code-sent" } as const;
  });
}

export function resetPassword(
  email: string,
  code: string,
  newPassword: string,
) {
  return orUnavailable(async () => {
    const response = await http.send("POST", "/password/reset", {
      body: { email, code, new_password: newPassword },
    });

    if (response.status === 400) return { kind: "invalid-code" } as const;
    if (!response.ok) throw unexpectedStatus(response);

    return { kind: "changed" } as const;
  });
}
