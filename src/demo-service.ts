import "server-only";

import {
  AuthServiceError,
  readJson,
  unexpectedStatus,
} from "bff-auth-kit/core";
import { z } from "zod";
import { http } from "./service-http";

// Solo para el panel de la portada: los controles del servicio simulado. No lo
// copies a tu proyecto.

const stateSchema = z.object({
  outage: z.boolean(),
  mfaCode: z.string().nullable(),
  inbox: z.array(
    z.object({
      to: z.string(),
      subject: z.string(),
      code: z.string().optional(),
      sentAt: z.string(),
    }),
  ),
});

export async function getDemoState() {
  try {
    const response = await http.send("GET", "/demo/state");

    return await readJson(response, stateSchema.parse);
  } catch (error) {
    if (!(error instanceof AuthServiceError)) throw error;

    return null; // el servicio simulado no está corriendo
  }
}

export async function sendDemoCommand(
  command: "outage" | "revoke" | "reset",
  body: Record<string, unknown> = {},
): Promise<void> {
  const response = await http.send("POST", `/demo/${command}`, { body });

  if (!response.ok) throw unexpectedStatus(response);
}
