import "server-only";

import {
  type AuthBackend,
  expiresIn,
  rateLimited,
  readJson,
  unexpectedStatus,
} from "bff-auth-kit/core";
import { z } from "zod";
import { http } from "./service-http";

// Cómo se habla con el servicio de autenticación. En tu proyecto cambian las
// rutas, los campos y los códigos de respuesta; lo que se devuelve, no.

export type Credentials = {
  readonly email: string;
  readonly password: string;
};

const restrictedSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().positive(),
  must_change_password: z.literal(true),
});
const fullSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().positive(),
  refresh_token: z.string().min(1),
});
const sessionSchema = z.union([restrictedSchema, fullSchema]);

const mfaSchema = z.object({
  mfa_token: z.string().min(1),
  expires_in: z.number().positive(),
});
const rejectedSchema = z.object({ reason: z.string() });

// Un 200 trae una sesión completa o, si la contraseña es temporal, una
// restringida que solo sirve para cambiarla.
async function readSession(response: Response) {
  const body = await readJson(response, sessionSchema.parse);
  const restricted = {
    accessToken: body.access_token,
    accessTokenExpiresAt: expiresIn(body.expires_in),
  };

  return "refresh_token" in body
    ? ({
        kind: "authenticated",
        session: { ...restricted, refreshToken: body.refresh_token },
      } as const)
    : ({ kind: "password-change-required", session: restricted } as const);
}

export const backend: AuthBackend<Credentials> = {
  async login({ email, password }, { deviceId }) {
    const response = await http.send("POST", "/login", {
      body: { email, password, device_id: deviceId },
    });

    switch (response.status) {
      case 200:
        return readSession(response);
      case 202: {
        const body = await readJson(response, mfaSchema.parse);

        return {
          kind: "mfa-required",
          challenge: {
            token: body.mfa_token,
            expiresAt: expiresIn(body.expires_in),
          },
        };
      }
      case 401:
        return { kind: "invalid-credentials" };
      case 403: {
        const { reason } = await readJson(response, rejectedSchema.parse);

        return { kind: "rejected", reason };
      }
      case 423:
        return { kind: "locked" };
      case 429:
        return rateLimited(response);
      default:
        throw unexpectedStatus(response);
    }
  },

  async verifyMfa(challengeToken, code, { deviceId }) {
    const response = await http.send("POST", "/mfa/verify", {
      body: { mfa_token: challengeToken, code, device_id: deviceId },
    });

    switch (response.status) {
      case 200:
        return readSession(response);
      case 401:
        return { kind: "invalid-code" };
      default:
        throw unexpectedStatus(response);
    }
  },

  async refresh(refreshToken, { deviceId }) {
    const response = await http.send("POST", "/refresh", {
      body: { refresh_token: refreshToken, device_id: deviceId },
    });

    if (response.status === 401) return { kind: "rejected" };
    if (response.status !== 200) throw unexpectedStatus(response);

    const result = await readSession(response);

    return result.kind === "authenticated"
      ? { kind: "refreshed", session: result.session }
      : { kind: "rejected" };
  },

  async changePassword(accessToken, currentPassword, newPassword) {
    const response = await http.send("POST", "/password/change", {
      body: { current_password: currentPassword, new_password: newPassword },
      accessToken,
    });

    switch (response.status) {
      case 200:
        return { kind: "changed" };
      case 400:
        return { kind: "password-rejected" };
      case 401:
        return { kind: "wrong-current-password" };
      default:
        throw unexpectedStatus(response);
    }
  },

  async logout({ refreshToken }) {
    if (!refreshToken) return;

    const response = await http.send("POST", "/logout", {
      body: { refresh_token: refreshToken },
    });

    if (!response.ok) throw unexpectedStatus(response);
  },
};
