import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { LoginForm } from "@/components/login-form";
import { noticeMessage } from "@/notices";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const notice = noticeMessage((await searchParams).notice);

  return (
    <AuthCard
      title="Entrar"
      links={[
        { href: "/forgot-password", label: "Olvidé mi contraseña" },
        { href: "/signup", label: "Crear cuenta" },
      ]}
    >
      {notice && <output className="notice">{notice}</output>}
      <LoginForm />
    </AuthCard>
  );
}
