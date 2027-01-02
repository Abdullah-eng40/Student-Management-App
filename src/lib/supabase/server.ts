import "server-only";
import { z } from "zod";

const signedInUser = z.object({ user: z.object({ id: z.uuid(), is_anonymous: z.boolean().optional() }) });

function authConfiguration() {
  const project = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_AUTH_KEY?.trim();
  if (!project || !key) return null;
  try {
    const url = new URL(project);
    const loopback = url.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
    if ((!loopback && url.protocol !== "https:") || url.username || url.password || url.origin !== project.replace(/\/$/, "")) return null;
    return { target: new URL("/auth/v1/token?grant_type=password", url), key };
  } catch {
    return null;
  }
}

export function signInConfigured() {
  return Boolean(authConfiguration() && process.env.DATABASE_URL_RUNTIME?.trim());
}

export async function authenticatePassword(email: string, password: string) {
  const config = authConfiguration();
  if (!config) return null;
  const response = await fetch(config.target, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: config.key },
    body: JSON.stringify({ email, password }),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) return null;
  const identity = signedInUser.safeParse(await response.json());
  return identity.success && !identity.data.user.is_anonymous ? identity.data.user.id : null;
}

// Storage operations remain server-only and are called after the application verifies
// actor, entitlement, campus and resource identity. The browser never sees a URL or key.
const admissionBucket = "school-admissions-private";
export const noticeBucket = "school-notices-private";
type PrivateBucket = typeof admissionBucket | typeof noticeBucket;

function serviceConfiguration() {
  const auth = authConfiguration();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!auth || !key) return null;
  const headers = new Headers({ apikey: key });
  // Legacy service-role JWTs use the Authorization header; current sb_secret keys
  // are API keys rather than bearer JWTs.
  if (!key.startsWith("sb_secret_")) headers.set("Authorization", `Bearer ${key}`);
  return { origin: auth.target.origin, headers };
}

const confirmedAuthIdentity = z.object({
  id: z.uuid(),
  is_anonymous: z.boolean().optional(),
  email_confirmed_at: z.string().datetime({ offset: true }).nullable().optional(),
  phone_confirmed_at: z.string().datetime({ offset: true }).nullable().optional(),
});

export async function verifyManagedAuthIdentity(id: string) {
  const config = serviceConfiguration();
  if (!config) throw new Error("Managed Auth identity verification unavailable.");
  const response = await fetch(new URL(`/auth/v1/admin/users/${encodeURIComponent(id)}`, config.origin), {
    headers: config.headers, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 404) {
    await response.body?.cancel();
    return false;
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error("Managed Auth identity verification failed.");
  }
  const identity = confirmedAuthIdentity.safeParse(await response.json());
  return identity.success && identity.data.id === id && !identity.data.is_anonymous &&
    Boolean(identity.data.email_confirmed_at || identity.data.phone_confirmed_at);
}
export function privateAdmissionStorageConfigured() {
  return Boolean(serviceConfiguration());
}

async function admissionStorage(path: string, method: string, extra?: HeadersInit, body?: BodyInit) {
  const config = serviceConfiguration();
  if (!config) throw new Error("Private document storage unavailable.");
  new Headers(extra).forEach((value, name) => config.headers.set(name, value));
  return fetch(new URL(path, config.origin), { method, body, headers: config.headers,
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20_000) });
}

function encodedObject(path: string, bucket: PrivateBucket) {
  return `${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

export function getAdmissionObject(path: string, range: string | null, head = false, bucket: PrivateBucket = admissionBucket) {
  return admissionStorage(`/storage/v1/object/authenticated/${encodedObject(path, bucket)}`, head ? "HEAD" : "GET",
    range ? { Range: range } : undefined);
}

export async function putAdmissionObject(path: string, content: Uint8Array, mime: string, checksum: string, bucket: PrivateBucket = admissionBucket) {
  const response = await admissionStorage(`/storage/v1/object/${encodedObject(path, bucket)}`, "POST",
    { "Content-Type": mime, "x-upsert": "false", "Cache-Control": "no-store" }, new Uint8Array(content));
  if (response.ok) {
    await response.body?.cancel();
    return;
  }
  await response.body?.cancel();
  // A lost response or failed reference commit can leave an object at this immutable
  // path. Never overwrite it: verify both size and hash before reusing it.
  const existing = await getAdmissionObject(path, null, false, bucket);
  if (existing.ok && Number(existing.headers.get("Content-Length")) === content.length) {
    const { createHash } = await import("node:crypto");
    const reader = existing.body?.getReader();
    if (reader) {
      const hash = createHash("sha256");
      let bytes = 0;
      try {
        for (;;) {
          const part = await reader.read();
          if (part.done) break;
          bytes += part.value.length;
          if (bytes > content.length) {
            await reader.cancel();
            throw new Error("Private document size mismatch.");
          }
          hash.update(part.value);
        }
      } finally { reader.releaseLock(); }
      if (bytes === content.length && hash.digest("hex") === checksum) return;
    }
  } else await existing.body?.cancel();
  throw new Error("Private document storage could not commit.");
}

export async function deleteAdmissionObject(path: string, bucket: PrivateBucket = admissionBucket) {
  const response = await admissionStorage(`/storage/v1/object/${bucket}`, "DELETE",
    { "Content-Type": "application/json" }, JSON.stringify({ prefixes: [path] }));
  await response.body?.cancel();
  if (!response.ok) throw new Error("Private document cleanup failed.");
}


export function authEmailFlowsEnabled() {
  return process.env.AUTH_EMAIL_FLOWS_ENABLED === "true" && signInConfigured() && Boolean(serviceConfiguration());
}

const emailIdentity = z.object({ id: z.uuid(), email: z.email().transform(value => value.toLowerCase()), is_anonymous: z.boolean().optional() });
const emailIdentityResponse = z.union([emailIdentity, z.object({ user: emailIdentity }).transform(value => value.user)]);

export async function inviteManagedAuthIdentity(email: string) {
  const config = serviceConfiguration();
  if (!authEmailFlowsEnabled() || !config) throw new Error("Managed Auth email flow unavailable.");
  config.headers.set("Content-Type", "application/json");
  const response = await fetch(new URL("/auth/v1/invite", config.origin), {
    method: "POST", headers: config.headers, body: JSON.stringify({ email }),
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 422 || response.status === 409) {
    await response.body?.cancel();
    return null;
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error("Invitation could not be confirmed.");
  }
  const identity = emailIdentityResponse.safeParse(await response.json());
  if (!identity.success || identity.data.email !== email || identity.data.is_anonymous) throw new Error("Invalid invitation identity.");
  return identity.data.id;
}

async function authEmailRequest(path: string, method: "POST" | "PUT", body: object, token?: string) {
  const config = authConfiguration();
  if (!authEmailFlowsEnabled() || !config) throw new Error("Managed Auth email flow unavailable.");
  const headers = new Headers({ "Content-Type": "application/json", apikey: config.key });
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(new URL(path, config.target.origin), {
    method, headers, body: JSON.stringify(body), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000),
  });
}

export async function requestManagedRecovery(email: string) {
  const response = await authEmailRequest("/auth/v1/recover", "POST", { email });
  await response.body?.cancel();
  // Provider rejects or rate limits individual addresses without revealing identity.
  if (response.status >= 500 || response.status === 401 || response.status === 403) throw new Error("Managed recovery unavailable.");
}

const verifiedEmailCode = z.object({ access_token: z.string().min(1).max(8192), user: emailIdentity });
export async function verifyManagedEmailCode(email: string, code: string, purpose: "invite" | "recovery") {
  const response = await authEmailRequest("/auth/v1/verify", "POST", { email, token: code, type: purpose });
  if (!response.ok) {
    await response.body?.cancel();
    if (response.status === 400 || response.status === 422 || response.status === 403) return null;
    throw new Error("Managed code verification unavailable.");
  }
  const result = verifiedEmailCode.safeParse(await response.json());
  return result.success && result.data.user.email === email && !result.data.user.is_anonymous
    ? { identity: result.data.user.id, token: result.data.access_token } : null;
}

export async function updateManagedPassword(identity: string, token: string, password: string) {
  const response = await authEmailRequest("/auth/v1/user", "PUT", { password }, token);
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error("Password update could not be confirmed.");
  }
  const user = emailIdentityResponse.safeParse(await response.json());
  if (!user.success || user.data.id !== identity || user.data.is_anonymous) throw new Error("Password update identity could not be confirmed.");
}
