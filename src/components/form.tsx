"use client";

import type { InputHTMLAttributes, ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/form-state";

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  readonly name: string;
  readonly label: string;
  readonly state: FormState;
  readonly hint?: ReactNode;
};

export function Field({ name, label, state, hint, ...input }: FieldProps) {
  const errors = state?.fieldErrors?.[name];
  const noteId = `${name}-note`;

  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        name={name}
        type="text"
        required
        defaultValue={state?.values?.[name]}
        aria-invalid={Boolean(errors)}
        aria-describedby={errors || hint ? noteId : undefined}
        {...input}
      />
      {errors ? (
        <p id={noteId} className="error">
          {errors.join(" ")}
        </p>
      ) : (
        hint && (
          <p id={noteId} className="hint">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

export function CodeField({ state }: { state: FormState }) {
  return (
    <Field
      name="code"
      label="Código"
      state={state}
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={12}
      hint={
        <>
          En esta demo está en el{" "}
          <a href="/" target="_blank" rel="noopener">
            panel de la portada
          </a>
          , que se abre en otra pestaña.
        </>
      }
    />
  );
}

export function FormMessage({ state }: { state: FormState }) {
  return state?.message ? (
    <p role="alert" className="alert">
      {state.message}
    </p>
  ) : null;
}

export function SubmitButton({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();

  return (
    <button type="submit" disabled={pending}>
      {pending ? "Un momento…" : children}
    </button>
  );
}
