const source = (bytes: Uint8Array): ArrayBuffer => bytes.slice().buffer as ArrayBuffer;

export async function encryptFile(file: File) {
  const rawKey = crypto.getRandomValues(new Uint8Array(32));
  const key = await crypto.subtle.importKey("raw", source(rawKey), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: source(iv) }, key, await file.arrayBuffer());
  const salt = crypto.getRandomValues(new Uint8Array(16)); // random format marker; key material is wrapped server-side
  return { ciphertext, rawKey: toBase64Url(rawKey), salt: toBase64Url(salt), iv: toBase64Url(iv) };
}

export async function decryptFile(file: { url: string; keyUrl: string; iv: string; contentType: string; fileName: string }, keyRequest?: RequestInit) {
  const [encryptedResponse, keyResponse] = await Promise.all([fetch(file.url, { cache: "no-store" }), fetch(file.keyUrl, { ...keyRequest, cache: "no-store" })]);
  if (!encryptedResponse.ok || !keyResponse.ok) throw new Error("Could not load this encrypted document.");
  const { key: encodedKey } = await keyResponse.json() as { key: string };
  const key = await crypto.subtle.importKey("raw", source(fromBase64Url(encodedKey)), { name: "AES-GCM" }, false, ["decrypt"]);
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: source(fromBase64Url(file.iv)) }, key, await encryptedResponse.arrayBuffer());
  return new File([clear], file.fileName, { type: file.contentType });
}

export const toBase64Url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
export const fromBase64Url = (value: string) => Uint8Array.from(atob(value.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0));
