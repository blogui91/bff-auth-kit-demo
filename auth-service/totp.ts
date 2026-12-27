import { createHmac } from "node:crypto";

// Código de 6 dígitos que cambia cada 30 s, como el de las apps de MFA.
export function totp(secret: string, now = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)));

  const hash = createHmac("sha1", secret).update(counter).digest();
  const offset = hash[19] & 15;
  const number = (hash.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;

  return String(number).padStart(6, "0");
}

// También acepta el anterior, por si cambió mientras se escribía.
export function isValidTotp(secret: string, code: string): boolean {
  const now = Date.now();

  return code === totp(secret, now) || code === totp(secret, now - 30_000);
}
