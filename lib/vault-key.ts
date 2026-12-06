import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

function wrappingKey() {
  const secret = process.env.VAULT_KEY_ENCRYPTION_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) throw new Error("VAULT_KEY_ENCRYPTION_SECRET must contain at least 32 bytes.");
  return createHash("sha256").update(secret).digest();
}

export function wrapVaultKey(rawKey: string) {
  const key = Buffer.from(rawKey, "base64url");
  if (key.length !== 32) throw new Error("Invalid vault encryption key.");
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", wrappingKey(), nonce);
  const encrypted = Buffer.concat([cipher.update(key), cipher.final()]);
  return `v1.${nonce.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function unwrapVaultKey(wrapped: string) {
  const [version, nonce, tag, encrypted] = wrapped.split(".");
  if (version !== "v1" || !nonce || !tag || !encrypted) throw new Error("Invalid wrapped vault key.");
  const decipher = createDecipheriv("aes-256-gcm", wrappingKey(), Buffer.from(nonce, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(encrypted, "base64url")), decipher.final()]).toString("base64url");
}
