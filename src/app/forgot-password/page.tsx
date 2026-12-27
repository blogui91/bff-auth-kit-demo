import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { ForgotPasswordForm } from "@/components/forgot-password-form";

export const metadata: Metadata = { title: "Recuperar contraseña" };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Recuperar contraseña"
      links={[{ href: "/login", label: "Volver a entrar" }]}
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
