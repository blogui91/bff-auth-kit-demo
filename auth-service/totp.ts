import { createHmac } from "node:crypto";

// Código de 6 dígitos que cambia cada 30 s, como el de las apps de MFA.
export function totp(secret: Buffer, now = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)));

  const hash = createHmac("sha1", secret).update(counter).digest();
  const offset = hash[19] & 15;
  const number = (hash.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;

  return String(number).padStart(6, "0");
}

// También acepta el anterior, por si cambió mientras se escribía.
export function isValidTotp(secret: Buffer, code: string): boolean {
  const now = Date.now();

  return code === totp(secret, now) || code === totp(secret, now - 30_000);
}

// Las apps de MFA reciben el secreto escrito en base32.
export function toBase32(secret: Buffer): string {
  const bits = [...secret].map((byte) => byte.toString(2).padStart(8, "0"));

  return (bits.join("").match(/.{1,5}/g) ?? [])
    .map((group) => Number.parseInt(group.padEnd(5, "0"), 2))
    .map((index) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"[index])
    .join("");
}
