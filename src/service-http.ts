import "server-only";

import { createHttpClient } from "bff-auth-kit/core";

// La conexión con el servicio de autenticación. La comparten auth-backend.ts
// (lo que pide la librería) y account-service.ts (registro, recuperación y MFA).
export const http = createHttpClient({
  getBaseUrl: () => process.env.AUTH_SERVICE_URL,
});
