import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { ChangePasswordForm } from "@/components/change-password-form";

export const metadata: Metadata = { title: "Cambiar contraseña" };

export default function ChangePasswordPage() {
  return (
    <AuthCard
      title="Cambia tu contraseña"
      intro="Tu contraseña es temporal. Elige una nueva para continuar."
    >
      <ChangePasswordForm />
    </AuthCard>
  );
}
