import { z } from "zod";

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email("Escribe un correo válido."));
const newPassword = z
  .string()
  .min(12, "Usa al menos 12 caracteres.")
  .max(256, "Usa menos de 256 caracteres.");

export const codeSchema = z
  .string()
  .transform((value) => value.replace(/\s/g, ""))
  .pipe(z.string().regex(/^\d{6}$/, "El código tiene 6 dígitos."));

// En el login también sirve un código de recuperación, con o sin guion.
export const loginCodeSchema = z
  .string()
  .transform((value) => value.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^(\d{6}|\d{10})$/));

export const passwordSchema = z.object({
  password: z.string().min(1, "Escribe tu contraseña.").max(256),
});

export const emailSchema = z.object({ email });

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Escribe tu contraseña.").max(256),
});

export const signupSchema = z.object({
  name: z.string().trim().min(1, "Escribe tu nombre.").max(80),
  email,
  password: newPassword,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Escribe tu contraseña actual.")
      .max(256),
    newPassword,
    confirmPassword: z.string(),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Las contraseñas no coinciden.",
  });

export const resetPasswordSchema = z.object({
  email,
  code: codeSchema,
  newPassword,
});
