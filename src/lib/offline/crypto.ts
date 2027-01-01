export type DeviceScope = {
  schoolId: string;
  campusId: string;
  actorId: string;
  deviceId: string;
  role: string;
};
export type Lease = { issuedAt: number; expiresAt: number };
export type Ciphertext = { iv: string; ciphertext: string };
export type VaultEnvelope = Ciphertext & { salt: string; version: 1 };
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const bytes = (value: string) => Uint8Array.from(atob(value), char => char.charCodeAt(0));
const encode = (value: ArrayBuffer | Uint8Array) => {
  const data = value instanceof Uint8Array ? value : new Uint8Array(value);
  let result = "";
  for (const byte of data) result += String.fromCharCode(byte);
  return btoa(result);
};
const aad = (scope: DeviceScope, purpose: string) => encoder.encode(JSON.stringify([
  1, scope.schoolId, scope.campusId, scope.actorId, scope.deviceId, scope.role, purpose,
]));
async function wrappingKey(passphrase: string, salt: Uint8Array<ArrayBuffer>) {
  if (passphrase.length < 12 || passphrase.length > 256) throw new Error("Use a passphrase of 12 to 256 characters.");
  const secret = await crypto.subtle.importKey("raw", encoder.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 600_000 },
    secret, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function seal(key: CryptoKey, data: Uint8Array<ArrayBuffer>, scope: DeviceScope, purpose: string): Promise<Ciphertext> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: aad(scope, purpose) }, key, data);
  return { iv: encode(iv), ciphertext: encode(encrypted) };
}
async function open(key: CryptoKey, data: Ciphertext, scope: DeviceScope, purpose: string) {
  return crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(data.iv), additionalData: aad(scope, purpose) },
    key, bytes(data.ciphertext));
}
export async function createVault(passphrase: string, scope: DeviceScope) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const raw = crypto.getRandomValues(new Uint8Array(32));
  try {
    const wrapping = await wrappingKey(passphrase, salt);
    const envelope: VaultEnvelope = { version: 1, salt: encode(salt), ...await seal(wrapping, raw, scope, "key") };
    const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
    return { envelope, key };
  } finally { raw.fill(0); }
}
export async function unlockVault(passphrase: string, envelope: VaultEnvelope, scope: DeviceScope) {
  if (envelope.version !== 1) throw new Error("Unsupported offline vault.");
  const wrapping = await wrappingKey(passphrase, bytes(envelope.salt));
  const raw = new Uint8Array(await open(wrapping, envelope, scope, "key"));
  try { return await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]); }
  finally { raw.fill(0); }
}
export async function encryptValue(key: CryptoKey, value: unknown, scope: DeviceScope, purpose: string) {
  return seal(key, encoder.encode(JSON.stringify(value)), scope, purpose);
}
export async function decryptValue(key: CryptoKey, value: Ciphertext, scope: DeviceScope, purpose: string): Promise<unknown> {
  return JSON.parse(decoder.decode(await open(key, value, scope, purpose)));
}
export function leaseValid(lease: Lease, now: number, lastSeen: number) {
  return Number.isFinite(now) && Number.isFinite(lastSeen) && Number.isFinite(lease.issuedAt)
    && Number.isFinite(lease.expiresAt) && now >= lastSeen && now >= lease.issuedAt && now < lease.expiresAt;
}
