import { readJson } from "bff-auth-kit/core";
import { decodeJwt } from "jose";
import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { logoutAction } from "@/actions/logout";
import { auth } from "@/auth";
import { http } from "@/service-http";

export const metadata: Metadata = { title: "Mi sesión" };

const profileSchema = z.object({ email: z.string() });

// Ejemplo de llamada a otra API con el token del usuario. Todo pasa en el
// servidor: a la página solo llega el correo.
async function getEmail(accessToken: string): Promise<string | null> {
  try {
    const response = await http.send("GET", "/me", { accessToken });

    return response.ok
      ? (await readJson(response, profileSchema.parse)).email
      : null;
  } catch {
    return null;
  }
}

const time = (seconds = 0) =>
  new Date(seconds * 1000).toLocaleTimeString("es-MX");

export default async function DashboardPage() {
  const user = await auth.requireUser();
  const accessToken = await auth.getAccessToken();
  const email = accessToken && (await getEmail(accessToken));
  const { iat, exp } = accessToken ? decodeJwt(accessToken) : {};

  return (
    <main className="card">
      <h1>Hola, {user.name}</h1>
      <dl>
        <dt>Rol</dt>
        <dd>{user.role}</dd>
        <dt>Correo, desde la API</dt>
        <dd>{email ?? "La API no responde"}</dd>
        <dt>Token emitido</dt>
        <dd>{time(iat)}</dd>
        <dt>Token vence</dt>
        <dd>{time(exp)}</dd>
      </dl>
      <p className="hint">
        Recarga después de un minuto: las horas cambian porque el proxy renovó
        la sesión. Tras 5 minutos sin actividad, se cierra.
      </p>
      <form action={logoutAction}>
        <button type="submit">Cerrar sesión</button>
      </form>
      <nav className="links">
        <Link href="/security" prefetch={false}>
          Seguridad
        </Link>
        <Link href="/admin" prefetch={false}>
          Página de administradores
        </Link>
      </nav>
    </main>
  );
}
