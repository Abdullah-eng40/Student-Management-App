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
