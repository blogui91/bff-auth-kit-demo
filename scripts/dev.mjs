// Levanta el servicio simulado y la app con un solo comando.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

if (!existsSync(".env.local")) {
  const secret = randomBytes(48).toString("base64url");
  const example = readFileSync(".env.example", "utf8");

  writeFileSync(
    ".env.local",
    example.replace("AUTH_SESSION_SECRET=", `AUTH_SESSION_SECRET=${secret}`),
  );
  console.log("Se creó .env.local con un secreto nuevo");
}

const run = (...args) => spawn(process.execPath, args, { stdio: "inherit" });

const children = [
  run("auth-service/server.ts"),
  run("node_modules/next/dist/bin/next", "dev", ...process.argv.slice(2)),
];

const stop = () => {
  for (const child of children) child.kill();
};

// Si uno termina, el otro no sirve solo.
for (const child of children) child.on("exit", stop);
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
