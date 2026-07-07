import { randomBytes } from "node:crypto";

/** Short URL-safe slug for a location QR code (printed on labels). */
export function generateQrSlug(): string {
  return randomBytes(8).toString("base64url");
}
