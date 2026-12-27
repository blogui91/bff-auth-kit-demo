import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getMfaStatus } from "@/account-service";
import { auth } from "@/auth";
import { AuthCard } from "@/components/auth-card";
import { DisableMfaForm } from "@/components/disable-mfa-form";
import { UNAVAILABLE } from "@/form-state";

export const metadata: Metadata = { title: "Seguridad" };

export default async function SecurityPage() {
  const accessToken = (await auth.getAccessToken()) ?? redirect("/login");
  const mfa = await getMfaStatus(accessToken);

  return (
    <AuthCard
      title="Seguridad"
      links={[{ href: "/dashboard", label: "Volver a mi sesión" }]}
    >
      <h3>Verificación en dos pasos</h3>
      {mfa.kind === "unavailable" ? (
        <p>{UNAVAILABLE}</p>
      ) : mfa.enabled ? (
        <>
          <p>
            Está activada. Códigos de recuperación sin usar:{" "}
            {mfa.recoveryCodesLeft}.
          </p>
          <DisableMfaForm />
        </>
      ) : (
        <>
          <p>
            Está desactivada. Al activarla, para entrar también hará falta un
            código de tu teléfono.
          </p>
          <p>
            <Link href="/security/enable" prefetch={false}>
              Activar
            </Link>
          </p>
        </>
      )}
    </AuthCard>
  );
}
