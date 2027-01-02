import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { actorForHash, HttpError, type Actor } from "./database";
import { permits, type Capability } from "@/lib/tenancy-permissions";
import type { Locale } from "@/lib/i18n/routing";

export const sessionCookie = "school_admin_session";

export function configuredAppOrigin() {
  const value = process.env.APP_ORIGIN?.trim() || "http://localhost:3000";
  const url = new URL(value);
  const loopback = url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.origin !== value || (url.protocol !== "https:" && !loopback)) {
    throw new HttpError(503, "UNAVAILABLE", "The application origin is not configured.");
  }
  return url.origin;
}

export function sessionCookieOptions() {
  return { httpOnly: true, sameSite: "lax" as const, path: "/", secure: configuredAppOrigin().startsWith("https:") };
}

export function hashSession(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function getSessionHash() {
  const token = (await cookies()).get(sessionCookie)?.value;
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? hashSession(token) : null;
}

export async function getActor() {
  const hash = await getSessionHash();
  return hash ? actorForHash(hash) : null;
}

export function announcementsEnabled() {
  return process.env.ANNOUNCEMENTS_ENABLED === "true";
}

export function classesCatalogEnabled() {
  return process.env.CLASSES_CALENDAR_STAFF_ENABLED === "true";
}

export function requireCapability(actor: Actor, capability: Capability) {
  if (!permits(actor.role, capability)) throw new HttpError(403, "FORBIDDEN", "This role cannot access the requested resource.");
  if (capability === "admissions" && !actor.admissions_enabled) {
    throw new HttpError(404, "NOT_FOUND", "The requested resource was not found.");
  }
  if ((capability === "announcements" && !announcementsEnabled()) ||
      ((capability === "catalog" || capability === "catalog:staff-write") && !classesCatalogEnabled())) {
    throw new HttpError(404, "NOT_FOUND", "The requested resource was not found.");
  }
}

export async function requirePageActor(locale: Locale, capability: Capability = "admissions") {
  const actor = await getActor();
  if (!actor) redirect(`/${locale}/login`);
  if (!permits(actor.role, capability) || (capability === "admissions" && !actor.admissions_enabled)) notFound();
  if ((capability === "announcements" && !announcementsEnabled()) ||
      ((capability === "catalog" || capability === "catalog:staff-write") && !classesCatalogEnabled())) notFound();
  return actor;
}

export function requireApproval(actor: Actor) {
  if (!actor.can_approve) throw new HttpError(403, "FORBIDDEN", "Approval permission is required.");
}
