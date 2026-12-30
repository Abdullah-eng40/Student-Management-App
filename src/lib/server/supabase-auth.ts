import "server-only";
import { z } from "zod";

const signedInUser = z.object({ user: z.object({ id: z.uuid(), is_anonymous: z.boolean().optional() }) });

export function signInConfigured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_AUTH_KEY && process.env.DATABASE_URL_RUNTIME);
}

export async function authenticatePassword(email: string, password: string) {
  const project = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_AUTH_KEY;
  if (!project || !key) return null;
  const target = new URL("/auth/v1/token?grant_type=password", project);
  if (target.protocol !== "https:" && !(target.protocol === "http:" && ["127.0.0.1", "localhost"].includes(target.hostname))) {
    return null;
  }
  const response = await fetch(target, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: key },
    body: JSON.stringify({ email, password }),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) return null;
  const identity = signedInUser.safeParse(await response.json());
  return identity.success && !identity.data.user.is_anonymous ? identity.data.user.id : null;
}
