import "server-only";

import {
  AuthServiceError,
  readJson,
  unexpectedStatus,
} from "bff-auth-kit/core";
import { z } from "zod";
import { http } from "./service-http";

// Registro, recuperación de contraseña y configuración de MFA. La librería no
// los incluye porque no abren ni cierran la sesión: son llamadas normales al
// servicio.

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

// --- MFA: necesita la sesión abierta, por eso recibe el access token ---

const mfaStatusSchema = z.object({
  enabled: z.boolean(),
  recovery_codes_left: z.number(),
});
const mfaSetupSchema = z.object({
  secret: z.string(),
  otpauth_uri: z.string().startsWith("otpauth://"),
});
const recoveryCodesSchema = z.object({ recovery_codes: z.array(z.string()) });

// Lo que puede contestar el servicio al pedir la contraseña.
function passwordRejection(status: number) {
  switch (status) {
    case 401:
      return { kind: "no-session" } as const;
    case 403:
      return { kind: "wrong-password" } as const;
    case 423:
      return { kind: "locked" } as const;
  }
}

export function getMfaStatus(accessToken: string) {
  return orUnavailable(async () => {
    const response = await http.send("GET", "/mfa", { accessToken });

    if (!response.ok) throw unexpectedStatus(response);

    const status = await readJson(response, mfaStatusSchema.parse);

    return {
      kind: "ok",
      enabled: status.enabled,
      recoveryCodesLeft: status.recovery_codes_left,
    } as const;
  });
}

export function startMfaSetup(accessToken: string, password: string) {
  return orUnavailable(async () => {
    const response = await http.send("POST", "/mfa/setup", {
      accessToken,
      body: { password },
    });
    const rejection = passwordRejection(response.status);

    if (rejection) return rejection;
    if (response.status === 409) return { kind: "already-enabled" } as const;
    if (!response.ok) throw unexpectedStatus(response);

    const setup = await readJson(response, mfaSetupSchema.parse);

    return {
      kind: "started",
      secret: setup.secret,
      uri: setup.otpauth_uri,
    } as const;
  });
}

export function confirmMfaSetup(accessToken: string, code: string) {
  return orUnavailable(async () => {
    const response = await http.send("POST", "/mfa/confirm", {
      accessToken,
      body: { code },
    });

    if (response.status === 401) return { kind: "no-session" } as const;
    if (response.status === 400) return { kind: "invalid-code" } as const;
    if (response.status === 409) return { kind: "expired" } as const;
    if (!response.ok) throw unexpectedStatus(response);

    const body = await readJson(response, recoveryCodesSchema.parse);

    return { kind: "enabled", recoveryCodes: body.recovery_codes } as const;
  });
}

export function disableMfa(accessToken: string, password: string) {
  return orUnavailable(async () => {
    const response = await http.send("POST", "/mfa/disable", {
      accessToken,
      body: { password },
    });
    const rejection = passwordRejection(response.status);

    if (rejection) return rejection;
    if (!response.ok) throw unexpectedStatus(response);

    return { kind: "disabled" } as const;
  });
}
