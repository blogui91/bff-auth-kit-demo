// Servicio de autenticación SIMULADO, solo para este ejemplo. Hace el papel del
// servicio que ya tiene tu empresa: guarda usuarios, revisa contraseñas y firma
// tokens. No lo uses en producción.
import { randomBytes } from "node:crypto";
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { exportJWK, generateKeyPair, jwtVerify, SignJWT } from "jose";
import {
  addUser,
  consumeCode,
  consumeRecoveryCode,
  disableMfa,
  enableMfa,
  passwordMatches,
  reset,
  sendCode,
  sendMail,
  setPassword,
  startMfa,
  store,
  type User,
  userById,
} from "./store.ts";
import { isValidTotp, toBase32, totp } from "./totp.ts";

const PORT = Number(process.env.AUTH_SERVICE_PORT ?? 4000);
const ISSUER = `http://127.0.0.1:${PORT}`;
const AUDIENCE = "demo-app";
// Corto a propósito, para ver la renovación: la app renueva cuando falta 1 min.
const ACCESS_SECONDS = 120;
const REFRESH_MS = 8 * 60 * 60_000;
const MFA_SECONDS = 300;
const MAX_FAILED_LOGINS = 5;

const keys = await generateKeyPair("RS256");
const kid = randomBytes(8).toString("hex");
const jwks = {
  keys: [{ ...(await exportJWK(keys.publicKey)), kid, use: "sig" }],
};

type Body = Record<string, unknown>;
type Reply = {
  status: number;
  body?: unknown;
  headers?: Record<string, string>;
};
type Handler = (body: Body, request: IncomingMessage) => Reply | Promise<Reply>;

const reply = (
  status: number,
  body?: unknown,
  headers?: Record<string, string>,
): Reply => ({ status, body, headers });
const text = (value: unknown) => (typeof value === "string" ? value : "");
const emailOf = (body: Body) => text(body.email).trim().toLowerCase();
const isStrong = (password: string) => password.length >= 12;
const newToken = () => randomBytes(32).toString("base64url");

function signAccessToken(user: User, restricted = false): Promise<string> {
  return new SignJWT({
    name: user.name,
    role: user.role,
    // Un token restringido solo sirve para cambiar la contraseña.
    pwd_change_required: restricted,
  })
    .setProtectedHeader({ alg: "RS256", kid })
    .setSubject(user.id)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_SECONDS}s`)
    .sign(keys.privateKey);
}

async function openSession(user: User, deviceId: string): Promise<Reply> {
  if (user.mustChangePassword) {
    return reply(200, {
      access_token: await signAccessToken(user, true),
      expires_in: ACCESS_SECONDS,
      must_change_password: true,
    });
  }

  const refreshToken = newToken();

  store.refreshTokens.set(refreshToken, {
    userId: user.id,
    deviceId,
    expiresAt: Date.now() + REFRESH_MS,
  });

  return reply(200, {
    access_token: await signAccessToken(user),
    expires_in: ACCESS_SECONDS,
    refresh_token: refreshToken,
  });
}

async function userFromBearer(request: IncomingMessage) {
  const token = request.headers.authorization?.replace(/^Bearer /, "") ?? "";

  try {
    const { payload } = await jwtVerify(token, keys.publicKey, {
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    const user = userById(payload.sub ?? "");

    return user && { user, restricted: payload.pwd_change_required === true };
  } catch {
    return undefined;
  }
}

// Para cambiar MFA no basta la sesión abierta: también se pide la contraseña.
// Los intentos fallidos cuentan junto con los del login.
function passwordRejection(user: User, password: string): Reply | null {
  if (user.failedLogins >= MAX_FAILED_LOGINS) return reply(423);

  if (!passwordMatches(user, password)) {
    user.failedLogins += 1;

    return reply(403);
  }

  user.failedLogins = 0;

  return null;
}

const routes: Record<string, Handler> = {
  "GET /.well-known/jwks.json": () => reply(200, jwks),

  async "POST /login"(body) {
    const user = store.users.get(emailOf(body));

    if (!user) return reply(401);
    if (user.scenario === "rate-limited") {
      return reply(429, undefined, { "Retry-After": "30" });
    }
    if (user.scenario === "locked" || user.failedLogins >= MAX_FAILED_LOGINS) {
      return reply(423);
    }
    if (!passwordMatches(user, text(body.password))) {
      user.failedLogins += 1;

      return reply(401);
    }

    user.failedLogins = 0;

    if (!user.verified) return reply(403, { reason: "email-not-verified" });

    const deviceId = text(body.device_id);

    if (user.mfaSecret) {
      const token = newToken();

      store.challenges.set(token, {
        userId: user.id,
        deviceId,
        expiresAt: Date.now() + MFA_SECONDS * 1000,
        attempts: 0,
      });

      return reply(202, { mfa_token: token, expires_in: MFA_SECONDS });
    }

    return openSession(user, deviceId);
  },

  "POST /mfa/verify"(body) {
    const token = text(body.mfa_token);
    const challenge = store.challenges.get(token);
    const user = challenge && userById(challenge.userId);

    if (
      !challenge ||
      !user?.mfaSecret ||
      challenge.expiresAt < Date.now() ||
      challenge.deviceId !== body.device_id ||
      challenge.attempts >= 5
    ) {
      return reply(401);
    }

    challenge.attempts += 1;

    const code = text(body.code);

    if (!isValidTotp(user.mfaSecret, code) && !consumeRecoveryCode(user, code))
      return reply(401);

    store.challenges.delete(token);

    return openSession(user, challenge.deviceId);
  },

  async "GET /mfa"(_body, request) {
    const session = await userFromBearer(request);

    if (!session || session.restricted) return reply(401);

    return reply(200, {
      enabled: Boolean(session.user.mfaSecret),
      recovery_codes_left: session.user.recoveryCodes.size,
    });
  },

  async "POST /mfa/setup"(body, request) {
    const session = await userFromBearer(request);

    if (!session || session.restricted) return reply(401);

    const { user } = session;

    if (user.mfaSecret) return reply(409);

    const rejection = passwordRejection(user, text(body.password));

    if (rejection) return rejection;

    const secret = toBase32(startMfa(user));
    const label = encodeURIComponent(`Demo:${user.email}`);

    return reply(200, {
      secret,
      otpauth_uri: `otpauth://totp/${label}?secret=${secret}&issuer=Demo`,
    });
  },

  // MFA se activa aquí, cuando el primer código demuestra que la app quedó bien.
  async "POST /mfa/confirm"(body, request) {
    const session = await userFromBearer(request);

    if (!session || session.restricted) return reply(401);

    const { user } = session;
    const pending = user.pendingMfa;

    if (!pending || pending.expiresAt < Date.now() || pending.attempts >= 5) {
      return reply(409);
    }

    pending.attempts += 1;

    if (!isValidTotp(pending.secret, text(body.code))) return reply(400);

    const codes = enableMfa(user, pending.secret);

    sendMail(user.email, "Activaste la verificación en dos pasos");

    return reply(200, { recovery_codes: codes });
  },

  async "POST /mfa/disable"(body, request) {
    const session = await userFromBearer(request);

    if (!session || session.restricted) return reply(401);

    const { user } = session;
    const rejection = passwordRejection(user, text(body.password));

    if (rejection) return rejection;

    disableMfa(user);
    sendMail(user.email, "Desactivaste la verificación en dos pasos");

    return reply(204);
  },

  "POST /refresh"(body) {
    const token = text(body.refresh_token);
    const saved = store.refreshTokens.get(token);

    // Cada refresh token sirve una sola vez.
    store.refreshTokens.delete(token);

    const user = saved && userById(saved.userId);

    if (
      !user ||
      saved.deviceId !== body.device_id ||
      saved.expiresAt < Date.now()
    ) {
      return reply(401);
    }

    return openSession(user, saved.deviceId);
  },

  "POST /logout"(body) {
    store.refreshTokens.delete(text(body.refresh_token));

    return reply(204);
  },

  async "POST /password/change"(body, request) {
    const session = await userFromBearer(request);

    if (
      !session ||
      !passwordMatches(session.user, text(body.current_password))
    ) {
      return reply(401);
    }

    const next = text(body.new_password);

    if (!isStrong(next) || passwordMatches(session.user, next)) {
      return reply(400);
    }

    setPassword(session.user, next);

    return reply(200);
  },

  // Siempre contesta igual, exista o no el correo: así nadie puede averiguar
  // quién tiene cuenta.
  "POST /signup"(body) {
    const email = emailOf(body);
    const password = text(body.password);

    if (!email || !text(body.name) || !isStrong(password)) return reply(400);

    const existing = store.users.get(email);

    if (existing?.verified) {
      sendMail(email, "Ya tienes una cuenta: inicia sesión");
    } else {
      addUser({ name: text(body.name), email, verified: false }, password);
      sendCode("signup", email, "Confirma tu correo");
    }

    return reply(202);
  },

  "POST /signup/verify"(body) {
    const email = emailOf(body);
    const user = store.users.get(email);

    if (!user || !consumeCode("signup", email, text(body.code)))
      return reply(400);

    user.verified = true;

    return reply(200);
  },

  "POST /password/forgot"(body) {
    const email = emailOf(body);

    if (store.users.get(email)?.verified) {
      sendCode("reset", email, "Recupera tu contraseña");
    }

    return reply(202);
  },

  "POST /password/reset"(body) {
    const email = emailOf(body);
    const user = store.users.get(email);
    const password = text(body.new_password);

    if (!isStrong(password)) return reply(422);
    if (!user || !consumeCode("reset", email, text(body.code)))
      return reply(400);

    setPassword(user, password);

    return reply(200);
  },

  // Una API privada cualquiera, para mostrar auth.getAccessToken().
  async "GET /me"(_body, request) {
    const session = await userFromBearer(request);

    if (!session || session.restricted) return reply(401);

    const { name, email, role } = session.user;

    return reply(200, { name, email, role });
  },

  // --- Panel de la demo. Un servicio real no tendría nada de esto. ---

  "GET /demo/state": () => {
    const mfaCodes = [...store.users.values()].flatMap((user) => {
      const secret = user.mfaSecret ?? user.pendingMfa?.secret;

      return secret ? [{ email: user.email, code: totp(secret) }] : [];
    });

    return reply(200, {
      outage: store.outage,
      inbox: store.inbox,
      mfaCodes,
    });
  },
  "POST /demo/outage"(body) {
    store.outage = body.on === true;

    return reply(204);
  },
  "POST /demo/revoke"() {
    store.refreshTokens.clear();

    return reply(204);
  },
  "POST /demo/reset"() {
    reset();

    return reply(204);
  },
};

async function readBody(request: IncomingMessage): Promise<Body> {
  let raw = "";

  for await (const chunk of request) {
    raw += chunk;
    if (raw.length > 10_000) throw new Error("Petición demasiado grande");
  }

  const parsed: unknown = raw ? JSON.parse(raw) : {};

  return parsed && typeof parsed === "object" ? (parsed as Body) : {};
}

async function handle(request: IncomingMessage): Promise<Reply> {
  const { pathname } = new URL(request.url ?? "/", ISSUER);

  if (store.outage && !pathname.startsWith("/demo/")) return reply(503);

  const route = `${request.method} ${pathname}`;

  if (!Object.hasOwn(routes, route)) return reply(404);

  try {
    return await routes[route](await readBody(request), request);
  } catch {
    return reply(400);
  }
}

async function onRequest(request: IncomingMessage, response: ServerResponse) {
  const { status, body, headers } = await handle(request);

  response.writeHead(status, {
    "Content-Type": "application/json",
    ...headers,
  });
  response.end(body === undefined ? undefined : JSON.stringify(body));
}

reset();
createServer(onRequest).listen(PORT, "127.0.0.1", () => {
  console.log(`Servicio de autenticación simulado en ${ISSUER}`);
});
