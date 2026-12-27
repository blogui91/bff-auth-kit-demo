import { auth } from "./auth";

// Revisa la sesión antes de cada página: la renueva, la cierra o manda al login.
export const proxy = auth.proxy;

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
