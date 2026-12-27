import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/auth";

export const metadata: Metadata = { title: "Administradores" };

// La librería dice quién es el usuario; qué puede ver lo decide cada página.
export default async function AdminPage() {
  const user = await auth.requireUser();

  return (
    <main className="card">
      {user.role === "admin" ? (
        <>
          <h1>Administradores</h1>
          <p>Entraste porque tu rol es admin.</p>
        </>
      ) : (
        <>
          <h1>No tienes acceso</h1>
          <p>
            Esta página es solo para administradores. Tu sesión sigue abierta.
          </p>
        </>
      )}
      <nav className="links">
        <Link href="/dashboard" prefetch={false}>
          Volver a mi sesión
        </Link>
      </nav>
    </main>
  );
}
