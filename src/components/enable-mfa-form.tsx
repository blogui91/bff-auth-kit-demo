"use client";

import { useActionState } from "react";
import { enableMfaAction } from "@/actions/security";
import { CodeField, Field, FormMessage, SubmitButton } from "./form";
import { QrCode } from "./qr-code";

export function EnableMfaForm() {
  const [state, action] = useActionState(enableMfaAction, {});
  const form = state.form ?? null;

  if (state.recoveryCodes) {
    return (
      <>
        <output className="notice">
          La verificación en dos pasos quedó activada.
        </output>
        <p>
          Guarda estos códigos en un lugar seguro. Si pierdes tu teléfono, cada
          uno te deja entrar una vez. No se volverán a mostrar.
        </p>
        <ul className="recovery">
          {state.recoveryCodes.map((code) => (
            <li key={code}>
              <code>{`${code.slice(0, 5)}-${code.slice(5)}`}</code>
            </li>
          ))}
        </ul>
      </>
    );
  }

  if (state.setup) {
    return (
      <form action={action} key="code">
        <p>
          Escanea el QR con una app como Google Authenticator y escribe el
          código que te muestre.
        </p>
        <QrCode value={state.setup.uri} label="QR para tu app" />
        <p className="hint">
          ¿Estás en el teléfono?{" "}
          <a href={state.setup.uri}>Ábrelo en tu app de autenticación</a> o
          escribe en ella esta clave:{" "}
          <code className="secret">{state.setup.secret}</code>
        </p>
        <CodeField state={form} />
        <FormMessage state={form} />
        <SubmitButton>Activar</SubmitButton>
      </form>
    );
  }

  return (
    <form action={action} key="password">
      <Field
        name="password"
        label="Contraseña"
        type="password"
        autoComplete="current-password"
        hint="Confirma que eres tú antes de seguir."
        state={form}
      />
      <FormMessage state={form} />
      <SubmitButton>Continuar</SubmitButton>
    </form>
  );
}
