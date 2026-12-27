import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Demo de bff-auth-kit", template: "%s · bff-auth-kit" },
  robots: { index: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body>
        <header className="top">
          <Link href="/">bff-auth-kit demo</Link>
          <nav>
            <Link href="/login">Entrar</Link>
            <Link href="/signup">Crear cuenta</Link>
            <Link href="/dashboard" prefetch={false}>
              Mi sesión
            </Link>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
