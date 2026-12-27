import type { Metadata } from "next";
import { auth } from "@/auth";
import { AuthCard } from "@/components/auth-card";
import { EnableMfaForm } from "@/components/enable-mfa-form";

export const metadata: Metadata = { title: "Activar verificación" };

export default async function EnableMfaPage() {
  await auth.requireUser();

  return (
    <AuthCard
      title="Activar la verificación en dos pasos"
      links={[{ href: "/security", label: "Volver a Seguridad" }]}
    >
      <EnableMfaForm />
    </AuthCard>
  );
}
