import "server-only";

import { createAuth, createJwtVerifier } from "bff-auth-kit/next";
import { z } from "zod";
import { backend } from "./auth-backend";

const claimsSchema = z.object({
  sub: z.string().min(1),
  name: z.string(),
  role: z.enum(["admin", "member"]),
  // Un token restringido no abre una sesión: solo cambia la contraseña.
  pwd_change_required: z.literal(false),
});

export type User = {
  readonly id: string;
  readonly name: string;
  readonly role: "admin" | "member";
};

export const auth = createAuth({
  backend,
  verifyAccessToken: createJwtVerifier<User>({
    getConfig: () => ({
      jwksUrl: `${process.env.AUTH_SERVICE_URL}/.well-known/jwks.json`,
      issuer: process.env.AUTH_ISSUER,
      audience: process.env.AUTH_AUDIENCE,
    }),
    toUser: (claims) => {
      const parsed = claimsSchema.safeParse(claims);

      if (!parsed.success) return null;

      const { sub, name, role } = parsed.data;

      return { id: sub, name, role };
    },
  }),
  // Rutas sin sesión, con sus subrutas ("/" solo abre la portada). /login ya
  // es pública.
  publicPaths: ["/", "/signup", "/forgot-password", "/change-password"],
  cookiePrefix: "demo",
  idleMinutes: 5,
  maxHours: 8,
});
