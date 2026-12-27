# bff-auth-kit demo

App de ejemplo con Next.js que usa [`bff-auth-kit`](https://github.com/blogui91/bff-auth-kit).
Incluye un servicio de autenticación simulado, así que funciona sin conectarse a nada.

## Arrancar

Requisitos: Node 24 y acceso de lectura al repo privado `bff-auth-kit`.

```bash
npm install
npm run dev
```

Abre <http://localhost:3000>. La primera vez se crea `.env.local` con un secreto nuevo. Usa los
puertos 3000 (app) y 4000 (servicio simulado).

## Flujos

Todas las cuentas usan la contraseña `Demo-Clave#2026`. Los códigos aparecen en el panel de la
portada, que hace de correo y de app de autenticación.

| Flujo | Cuenta | Código de la app | ¿Lo resuelve la librería? |
|---|---|---|---|
| Login | `ana@demo.test` | `actions/login.ts` | Sí |
| Login con MFA | `mfa@demo.test` | `actions/mfa.ts` | Sí |
| Contraseña temporal | `temporal@demo.test` | `actions/change-password.ts` | Sí |
| Logout | Cualquiera | `actions/logout.ts` | Sí |
| Renovación, inactividad y cierre | Cualquiera | `proxy.ts` | Sí |
| Llamar a otra API con el token | Cualquiera | `app/dashboard/page.tsx` | Da el token; la llamada es tuya |
| Página por rol | `admin@demo.test` | `app/admin/page.tsx` | Dice quién es; el permiso es tuyo |
| Activar y desactivar MFA | `ana@demo.test` | `actions/security.ts` | No; da el token |
| Registro con código por correo | Un correo inventado | `actions/signup.ts` | No |
| Recuperar contraseña | `ana@demo.test` | `actions/forgot-password.ts` | No |

El registro, la recuperación y la configuración de MFA no abren ni cierran la sesión: son llamadas
normales al servicio, en `src/account-service.ts`.

### Activar MFA

En **Mi sesión → Seguridad** se confirma la contraseña, se escanea el QR con una app como Google
Authenticator y se escribe el primer código. Solo entonces queda activo, y se muestran una vez 8
códigos de recuperación. Tu servicio necesita cuatro operaciones:

| Operación | Qué hace |
|---|---|
| `GET /mfa` | Dice si está activo y cuántos códigos de recuperación quedan |
| `POST /mfa/setup` | Pide la contraseña y devuelve el secreto y la dirección del QR |
| `POST /mfa/confirm` | Valida el primer código, activa MFA y da los códigos de recuperación |
| `POST /mfa/disable` | Pide la contraseña y lo desactiva |

El servicio guarda el secreto, nunca la app web. En uno real, además, cífralo y rechaza un código de
6 dígitos que ya se usó; el simulado no lo hace.

También hay cuentas que muestran cada rechazo: `bloqueada@demo.test`, `limite@demo.test` y
`sin-verificar@demo.test`. Desde el panel puedes apagar el servicio, revocar las sesiones y
reiniciar los datos.

## Dónde está cada cosa

```
auth-service/            servicio SIMULADO: hace el papel del que ya tienes
src/
├── auth-backend.ts      cómo se habla con el servicio: login, MFA, renovar…
├── auth.ts              createAuth: rutas públicas, tiempos y quién es el usuario
├── proxy.ts             protege las rutas
├── account-service.ts   registro, recuperación y MFA
├── service-http.ts      la conexión que comparten los dos
├── actions/             Server Actions: validan, llaman y redirigen
├── components/          formularios
├── app/                 pantallas
├── notices.ts           avisos del login
└── demo-service.ts      controles del panel
test/flows.test.mjs      recorre todos los flujos
```

Empieza por `src/auth.ts` y sigue con `src/actions/login.ts`.

## Llevarlo a tu proyecto

1. Instala la librería y copia `src/auth.ts`, `src/auth-backend.ts`, `src/service-http.ts` y
   `src/proxy.ts`.
2. En `auth-backend.ts` pon las rutas, campos y códigos de tu servicio.
3. En `auth.ts` ajusta los claims, las rutas públicas, `cookiePrefix` y los tiempos.
4. Copia las actions y pantallas que necesites.

No copies `auth-service/`, `demo-service.ts`, `actions/demo.ts` ni el panel de la portada: son solo
para la demo y enseñan los códigos a cualquiera.

## Comandos

```bash
npm test            # todos los flujos, en los puertos 3100 y 4100
npm run typecheck
npm run lint
npm run build
```

Cierra `npm run dev` antes de correr las pruebas: Next no permite dos servidores de desarrollo en
la misma carpeta.

## Qué no incluye

- Entrar con Google u otro proveedor: la librería espera tu propio formulario.
- Correos reales. Los datos viven en memoria y se borran al reiniciar el servicio.
