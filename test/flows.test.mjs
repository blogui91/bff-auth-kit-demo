// Recorre los flujos como un navegador sin JavaScript: levanta el servicio
// simulado y la app, manda los formularios y revisa a dónde llevan.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { after, before, test } from "node:test";

const SERVICE = "http://127.0.0.1:4100";
const APP = "http://localhost:3100";
const PASSWORD = "Demo-Clave#2026";
const NEW_PASSWORD = "Otra-Clave#2026";

const env = {
  ...process.env,
  AUTH_SERVICE_PORT: "4100",
  AUTH_SERVICE_URL: SERVICE,
  AUTH_ISSUER: SERVICE,
  AUTH_AUDIENCE: "demo-app",
  AUTH_SESSION_SECRET: randomBytes(48).toString("base64url"),
};
// El ejecutor de pruebas no debe cambiar cómo arranca Next.
delete env.NODE_ENV;
delete env.NODE_TEST_CONTEXT;

const children = [];
let output = "";

function start(...args) {
  const child = spawn(process.execPath, args, { env });

  child.stdout.on("data", (data) => {
    output += data;
  });
  child.stderr.on("data", (data) => {
    output += data;
  });
  children.push(child);
}

async function waitFor(url) {
  for (let i = 0; i < 120; i++) {
    try {
      return await fetch(url);
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }

  throw new Error(`No arrancó ${url}\n${output}`);
}

before(async () => {
  start("auth-service/server.ts");
  start("node_modules/next/dist/bin/next", "dev", "-p", "3100");
  await waitFor(`${SERVICE}/demo/state`);
  await waitFor(`${APP}/login`);
});

after(() => {
  for (const child of children) child.kill();
});

const decodeHtml = (text) =>
  text
    .replaceAll("&quot;", '"')
    .replaceAll("&#x27;", "'")
    .replaceAll("&amp;", "&");

class Browser {
  cookies = new Map();
  html = "";

  headers() {
    return {
      cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
      origin: APP,
    };
  }

  // Devuelve la ruta a la que redirige, o el status si no redirige.
  async request(path, init = {}) {
    const response = await fetch(APP + path, {
      ...init,
      headers: this.headers(),
      redirect: "manual",
    });

    this.setCookies = response.headers.getSetCookie();
    for (const cookie of this.setCookies) {
      const [pair, ...attributes] = cookie.split("; ");
      const [name, value] = pair.split(/=(.*)/s);

      if (attributes.some((item) => /^max-age=0$/i.test(item))) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, value);
      }
    }

    this.html = await response.text();

    const location = response.headers.get("location");

    if (!location) return response.status;

    const url = new URL(location, APP);

    return url.pathname + url.search;
  }

  // Llena el formulario de la página que está abierta.
  send(path, values) {
    const form = this.html.split("<form")[1].split("</form>")[0];
    const body = new FormData();

    for (const [input] of form.matchAll(/<input[^>]*type="hidden"[^>]*>/g)) {
      const name = /name="([^"]*)"/.exec(input)[1];
      const value = /value="([^"]*)"/.exec(input)?.[1] ?? "";

      body.set(decodeHtml(name), decodeHtml(value));
    }
    for (const [name, value] of Object.entries(values)) body.set(name, value);

    return this.request(path, { method: "POST", body });
  }

  async fill(path, values) {
    await this.request(path);

    return this.send(path, values);
  }

  login(email, password = PASSWORD) {
    return this.fill("/login", { email, password });
  }
}

const demo = async () => (await fetch(`${SERVICE}/demo/state`)).json();
const command = (name, body = {}) =>
  fetch(`${SERVICE}/demo/${name}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
const mfaCode = async (email) =>
  (await demo()).mfaCodes.find((item) => item.email === email).code;
const wrongCode = (code) => (code === "000000" ? "111111" : "000000");
const lastCode = async (email) =>
  (await demo()).inbox.find((mail) => mail.to === email && mail.code).code;

test("sin sesión, lo privado manda al login y lo público abre", async () => {
  const browser = new Browser();

  assert.equal(await browser.request("/dashboard"), "/login");
  assert.equal(await browser.request("/admin"), "/login");
  for (const path of ["/", "/signup", "/forgot-password", "/change-password"]) {
    assert.equal(await browser.request(path), 200, path);
  }
});

test("login, página por rol y logout", async () => {
  const browser = new Browser();

  assert.equal(await browser.login("ana@demo.test"), "/dashboard");
  for (const cookie of browser.setCookies) {
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=strict/i);
  }

  assert.equal(await browser.request("/dashboard"), 200);
  assert.match(browser.html, /ana@demo\.test/); // viene de la API privada
  assert.ok(!browser.html.includes(browser.cookies.get("demo_access")));
  assert.ok(!browser.html.includes(browser.cookies.get("demo_refresh")));

  await browser.request("/admin");
  assert.match(browser.html, /No tienes acceso/);

  await browser.request("/dashboard");
  assert.equal(
    await browser.send("/dashboard", {}),
    "/login?notice=logged-out",
  );
  assert.equal(await browser.request("/dashboard"), "/login");
});

test("un administrador entra a su página", async () => {
  const browser = new Browser();

  await browser.login("admin@demo.test");
  await browser.request("/admin");
  assert.match(browser.html, /tu rol es admin/);
});

test("cada rechazo del login muestra su mensaje", async () => {
  const cases = [
    ["ana@demo.test", "Incorrecta#2026", /Correo o contraseña incorrectos/],
    ["nadie@demo.test", PASSWORD, /Correo o contraseña incorrectos/],
    ["bloqueada@demo.test", PASSWORD, /bloqueada temporalmente/],
    ["limite@demo.test", PASSWORD, /Espera 30 segundos/],
    ["sin-verificar@demo.test", PASSWORD, /Falta confirmar tu correo/],
    ["no-es-correo", PASSWORD, /Escribe un correo válido/],
  ];

  for (const [email, password, message] of cases) {
    const browser = new Browser();

    assert.equal(await browser.login(email, password), 200);
    assert.match(browser.html, message);
    assert.ok(!browser.cookies.has("demo_access"));
  }
});

test("MFA: pide el código antes de abrir la sesión", async () => {
  const browser = new Browser();

  assert.equal(
    await browser.fill("/login/mfa", { code: "123456" }),
    "/login?notice=mfa-expired",
  );
  assert.equal(await browser.login("mfa@demo.test"), "/login/mfa");
  assert.equal(await browser.request("/dashboard"), "/login");

  await browser.fill("/login/mfa", {
    code: wrongCode(await mfaCode("mfa@demo.test")),
  });
  assert.match(browser.html, /Código incorrecto o vencido/);
  assert.equal(
    await browser.fill("/login/mfa", {
      code: await mfaCode("mfa@demo.test"),
    }),
    "/dashboard",
  );
  assert.equal(await browser.request("/dashboard"), 200);
});

test("Seguridad: activa MFA, entra con recuperación y lo desactiva", async () => {
  const browser = new Browser();
  const email = "admin@demo.test";
  const page = "/security/enable";

  assert.equal(await browser.request("/security"), "/login");
  await browser.login(email);
  await browser.request("/security");
  assert.match(browser.html, /Está desactivada/);

  await browser.fill(page, { password: "Incorrecta#2026" });
  assert.match(browser.html, /contraseña es incorrecta/);
  await browser.send(page, { password: PASSWORD });

  const secret = /otpauth:[^"]*secret=([A-Z2-7]{32})/.exec(browser.html)[1];

  // Mientras no se confirme, el login sigue sin pedir código.
  assert.equal(await new Browser().login(email), "/dashboard");

  const code = await mfaCode(email);

  await browser.send(page, { code: wrongCode(code) });
  assert.match(browser.html, /Código incorrecto/);
  assert.ok(browser.html.includes(secret)); // sigue siendo el mismo QR
  await browser.send(page, { code: await mfaCode(email) });

  const recovery = browser.html.match(/\d{5}-\d{5}/g);

  assert.equal(new Set(recovery).size, 8);
  await browser.request("/security");
  assert.match(browser.html, /Está activada/);
  assert.ok(!browser.html.includes(recovery[0])); // solo se ven una vez
  assert.equal(await browser.fill(page, { password: PASSWORD }), "/security");

  const other = new Browser();

  assert.equal(await other.login(email), "/login/mfa");
  assert.equal(
    await other.fill("/login/mfa", { code: recovery[0] }),
    "/dashboard",
  );
  await other.login(email);
  await other.fill("/login/mfa", { code: recovery[0] });
  assert.match(other.html, /Código incorrecto o vencido/); // ya se usó

  await browser.fill("/security", { password: "Incorrecta#2026" });
  assert.match(browser.html, /contraseña es incorrecta/);
  assert.equal(
    await browser.send("/security", { password: PASSWORD }),
    "/security",
  );
  assert.equal(await new Browser().login(email), "/dashboard");
});

test("contraseña temporal: hay que cambiarla para entrar", async () => {
  const browser = new Browser();
  const email = "temporal@demo.test";

  assert.equal(await browser.login(email), "/change-password");
  assert.equal(await browser.request("/dashboard"), "/login");

  await browser.fill("/change-password", {
    currentPassword: PASSWORD,
    newPassword: PASSWORD,
    confirmPassword: PASSWORD,
  });
  assert.match(browser.html, /debe ser distinta/);
  assert.equal(
    await browser.fill("/change-password", {
      currentPassword: PASSWORD,
      newPassword: NEW_PASSWORD,
      confirmPassword: NEW_PASSWORD,
    }),
    "/login?notice=password-changed",
  );
  assert.equal(await browser.login(email, NEW_PASSWORD), "/dashboard");
});

test("registro: confirma el correo y luego entra", async () => {
  const browser = new Browser();
  const email = "nueva@demo.test";

  await browser.fill("/signup", { name: "Nueva", email, password: "corta" });
  assert.match(browser.html, /al menos 12 caracteres/);

  await browser.fill("/signup", { name: "Nueva", email, password: PASSWORD });
  assert.match(browser.html, /le enviamos/);

  const code = await lastCode(email);

  await browser.send("/signup", {
    code: wrongCode(code),
  });
  assert.match(browser.html, /Código incorrecto/);
  assert.equal(
    await browser.send("/signup", { code }),
    "/login?notice=account-created",
  );
  assert.equal(await browser.login(email), "/dashboard");
});

test("registro y recuperación no revelan si un correo tiene cuenta", async () => {
  const browser = new Browser();

  await browser.fill("/signup", {
    name: "X",
    email: "admin@demo.test",
    password: PASSWORD,
  });
  assert.match(browser.html, /le enviamos/);
  assert.equal((await demo()).inbox[0].code, undefined);

  await browser.fill("/forgot-password", { email: "nadie@demo.test" });
  assert.match(browser.html, /le enviamos/);
});

test("recuperar contraseña: la anterior deja de servir", async () => {
  const browser = new Browser();
  const email = "ana@demo.test";

  await browser.fill("/forgot-password", { email });
  assert.equal(
    await browser.send("/forgot-password", {
      code: await lastCode(email),
      newPassword: NEW_PASSWORD,
    }),
    "/login?notice=password-changed",
  );
  await browser.login(email);
  assert.match(browser.html, /incorrectos/);
  assert.equal(await browser.login(email, NEW_PASSWORD), "/dashboard");
});

test("renueva la sesión, y la cierra si el servicio la revocó", async () => {
  const browser = new Browser();

  await browser.login("admin@demo.test");

  const refresh = browser.cookies.get("demo_refresh");

  browser.cookies.delete("demo_access"); // como si hubiera vencido
  assert.equal(await browser.request("/dashboard"), 200);
  assert.notEqual(browser.cookies.get("demo_refresh"), refresh);

  await command("revoke");
  browser.cookies.delete("demo_access");
  assert.equal(await browser.request("/dashboard"), "/login?notice=rejected");
});

test("con el servicio caído avisa y conserva las sesiones", async () => {
  const browser = new Browser();

  await browser.login("admin@demo.test");
  await command("outage", { on: true });

  try {
    assert.equal(await browser.request("/dashboard"), 200);
    assert.match(browser.html, /La API no responde/);

    const visitor = new Browser();

    await visitor.login("ana@demo.test");
    assert.match(visitor.html, /El servicio no responde/);

    const access = browser.cookies.get("demo_access");

    browser.cookies.delete("demo_access");
    assert.equal(await browser.request("/dashboard"), 503);
    assert.ok(browser.cookies.has("demo_refresh"));
    browser.cookies.set("demo_access", access);
  } finally {
    await command("outage", { on: false });
  }

  assert.equal(await browser.request("/dashboard"), 200);
});
