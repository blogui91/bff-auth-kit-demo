import Link from "next/link";
import {
  resetDemoAction,
  revokeSessionsAction,
  toggleOutageAction,
} from "@/actions/demo";
import { getDemoState } from "@/demo-service";

const FLOWS = [
  {
    name: "Login",
    account: "ana@demo.test",
    stops: ["Entrar", "Mi sesión"],
    href: "/login",
  },
  {
    name: "Login con MFA",
    account: "mfa@demo.test",
    stops: ["Entrar", "Código", "Mi sesión"],
    href: "/login",
  },
  {
    name: "Activar MFA",
    account: "ana@demo.test, desde Mi sesión > Seguridad",
    stops: ["Entrar", "Escanear el QR", "Guardar los códigos"],
    href: "/security",
  },
  {
    name: "Contraseña temporal",
    account: "temporal@demo.test",
    stops: ["Entrar", "Cambiar contraseña", "Entrar de nuevo"],
    href: "/login",
  },
  {
    name: "Registro",
    account: "Cualquier correo inventado",
    stops: ["Tus datos", "Código", "Entrar"],
    href: "/signup",
  },
  {
    name: "Recuperar contraseña",
    account: "ana@demo.test",
    stops: ["Tu correo", "Código y contraseña nueva", "Entrar"],
    href: "/forgot-password",
  },
  {
    name: "Página por rol",
    account: "admin@demo.test",
    stops: ["Entrar", "Mi sesión", "Administradores"],
    href: "/login",
  },
];

const REJECTIONS = [
  ["bloqueada@demo.test", "Cuenta bloqueada"],
  ["limite@demo.test", "Demasiados intentos, con espera"],
  ["sin-verificar@demo.test", "Correo sin confirmar"],
];

export default async function HomePage() {
  const demo = await getDemoState();

  return (
    <main className="home">
      <section>
        <h1>Prueba cada flujo de autenticación</h1>
        <p>
          Todas las cuentas usan la contraseña <code>Demo-Clave#2026</code>.
        </p>
        <ul className="flows">
          {FLOWS.map(({ name, account, stops, href }) => (
            <li key={name}>
              <h2>
                <Link href={href}>{name}</Link>
              </h2>
              <p>{account}</p>
              <ol>
                {stops.map((stop) => (
                  <li key={stop}>{stop}</li>
                ))}
              </ol>
            </li>
          ))}
        </ul>
        <h2>Cuentas que no pueden entrar</h2>
        <dl>
          {REJECTIONS.map(([account, result]) => (
            <div key={account}>
              <dt>{account}</dt>
              <dd>{result}</dd>
            </div>
          ))}
        </dl>
      </section>

      <aside>
        <h2>Panel del servicio simulado</h2>
        {demo ? (
          <>
            <h3>Códigos MFA</h3>
            <ul className="inbox">
              {demo.mfaCodes.map(({ email, code }) => (
                <li key={email}>
                  <strong className="code">{code}</strong>
                  <span className="hint">{email}</span>
                </li>
              ))}
            </ul>
            <p className="hint">
              Cambian cada 30 segundos. Recarga para ver otros.
            </p>

            <h3>Correos enviados</h3>
            {demo.inbox.length === 0 ? (
              <p className="hint">
                Aquí llegan los códigos de registro y recuperación.
              </p>
            ) : (
              <ul className="inbox">
                {demo.inbox.map((mail) => (
                  <li key={mail.sentAt + mail.to}>
                    {mail.code && <strong className="code">{mail.code}</strong>}
                    {mail.subject}
                    <span className="hint">{mail.to}</span>
                  </li>
                ))}
              </ul>
            )}

            <h3>Provoca una falla</h3>
            <form action={toggleOutageAction}>
              <input type="hidden" name="on" value={String(!demo.outage)} />
              <button type="submit" className="secondary">
                {demo.outage ? "Encender el servicio" : "Apagar el servicio"}
              </button>
              <p className="hint">
                {demo.outage
                  ? "Está apagado: el login avisa y las sesiones abiertas siguen."
                  : "El login avisará que el servicio no responde."}
              </p>
            </form>
            <form action={revokeSessionsAction}>
              <button type="submit" className="secondary">
                Revocar las sesiones
              </button>
              <p className="hint">
                Se cierran al renovar, en un minuto como máximo.
              </p>
            </form>
            <form action={resetDemoAction}>
              <button type="submit" className="secondary">
                Reiniciar los datos
              </button>
            </form>
          </>
        ) : (
          <p>
            El servicio simulado no responde. Arráncalo con{" "}
            <code>npm run dev</code>.
          </p>
        )}
      </aside>
    </main>
  );
}
