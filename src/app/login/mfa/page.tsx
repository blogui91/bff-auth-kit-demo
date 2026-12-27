import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { MfaForm } from "@/components/mfa-form";

export const metadata: Metadata = { title: "Verificación en dos pasos" };

export default function MfaPage() {
  return (
    <AuthCard
      title="Verificación en dos pasos"
      intro="Escribe el código de 6 dígitos de tu app de autenticación. Si no la tienes, usa un código de recuperación."
      links={[{ href: "/login", label: "Volver a entrar" }]}
    >
      <MfaForm />
    </AuthCard>
  );
}
