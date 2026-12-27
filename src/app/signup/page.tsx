import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { SignupForm } from "@/components/signup-form";

export const metadata: Metadata = { title: "Crear cuenta" };

export default function SignupPage() {
  return (
    <AuthCard
      title="Crear cuenta"
      links={[{ href: "/login", label: "Ya tengo cuenta" }]}
    >
      <SignupForm />
    </AuthCard>
  );
}
