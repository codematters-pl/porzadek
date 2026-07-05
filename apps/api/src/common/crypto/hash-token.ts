import { createHash, randomBytes } from "node:crypto";

/** 256-bit URL-safe random token (plaintext — shown once, never stored). */
export function generateUrlToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Unsalted SHA-256 hex. Safe here: input is already 256 bits of entropy. */
export function hashUrlToken(plaintext: string): string {
  return createHash("sha256").update(plaintext).digest("hex");
}
