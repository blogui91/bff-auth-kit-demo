import {
  randomInt,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";

// Todo vive en memoria: al reiniciar el servicio se vuelve al estado inicial.

export const DEMO_PASSWORD = "Demo-Clave#2026";

export type User = {
  id: string;
  name: string;
  email: string;
  password: Buffer;
  role: "admin" | "member";
  verified: boolean;
  mfaSecret?: string;
  mustChangePassword?: boolean;
  failedLogins: number;
  // Cuentas de ejemplo que siempre contestan lo mismo.
  scenario?: "locked" | "rate-limited";
};

type Code = { code: string; expiresAt: number; attempts: number };
type Refresh = { userId: string; deviceId: string; expiresAt: number };
type Challenge = Refresh & { attempts: number };
type Mail = { to: string; subject: string; code?: string; sentAt: string };

const hash = (password: string, id: string) => scryptSync(password, id, 32);

export const store = {
  users: new Map<string, User>(), // por correo
  refreshTokens: new Map<string, Refresh>(),
  challenges: new Map<string, Challenge>(),
  codes: new Map<string, Code>(), // "signup:correo" o "reset:correo"
  inbox: [] as Mail[],
  outage: false,
};

export function addUser(
  data: Pick<User, "name" | "email"> & Partial<User>,
  password = DEMO_PASSWORD,
): User {
  const id = randomUUID();
  const user: User = {
    role: "member",
    verified: true,
    failedLogins: 0,
    ...data,
    id,
    password: hash(password, id),
  };

  store.users.set(user.email, user);

  return user;
}

export function passwordMatches(user: User, password: string): boolean {
  return timingSafeEqual(user.password, hash(password, user.id));
}

// Cambiar la contraseña cierra las demás sesiones del usuario.
export function setPassword(user: User, password: string): void {
  user.password = hash(password, user.id);
  user.mustChangePassword = false;
  user.failedLogins = 0;

  for (const [token, refresh] of store.refreshTokens) {
    if (refresh.userId === user.id) store.refreshTokens.delete(token);
  }
}

export function userById(id: string): User | undefined {
  return [...store.users.values()].find((user) => user.id === id);
}

export function sendMail(to: string, subject: string, code?: string): void {
  store.inbox.unshift({ to, subject, code, sentAt: new Date().toISOString() });
  store.inbox.length = Math.min(store.inbox.length, 10);
}

export function sendCode(
  purpose: "signup" | "reset",
  email: string,
  subject: string,
): void {
  const code = String(randomInt(1_000_000)).padStart(6, "0");

  store.codes.set(`${purpose}:${email}`, {
    code,
    expiresAt: Date.now() + 10 * 60_000,
    attempts: 0,
  });
  sendMail(email, subject, code);
}

// Un código sirve una vez, dura 10 minutos y admite 5 intentos.
export function consumeCode(
  purpose: "signup" | "reset",
  email: string,
  code: string,
): boolean {
  const key = `${purpose}:${email}`;
  const saved = store.codes.get(key);

  if (!saved || saved.expiresAt < Date.now() || saved.attempts >= 5) {
    return false;
  }

  saved.attempts += 1;

  if (saved.code !== code) return false;

  store.codes.delete(key);

  return true;
}

export function reset(): void {
  store.users.clear();
  store.refreshTokens.clear();
  store.challenges.clear();
  store.codes.clear();
  store.inbox.length = 0;
  store.outage = false;

  addUser({ name: "Ana", email: "ana@demo.test" });
  addUser({ name: "Leo", email: "admin@demo.test", role: "admin" });
  addUser({
    name: "Mía",
    email: "mfa@demo.test",
    mfaSecret: "secreto-de-ejemplo",
  });
  addUser({
    name: "Teo",
    email: "temporal@demo.test",
    mustChangePassword: true,
  });
  addUser({
    name: "Sol",
    email: "sin-verificar@demo.test",
    verified: false,
  });
  addUser({ name: "Bea", email: "bloqueada@demo.test", scenario: "locked" });
  addUser({
    name: "Rui",
    email: "limite@demo.test",
    scenario: "rate-limited",
  });
}
