import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { database, HttpError, type Actor } from "./database";
import type { Locale } from "@/lib/i18n/routing";

export const sessionCookie = "school_admin_session";

export function hashSession(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function getActor() {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const { rows } = await (await database()).query<Actor>("select * from school_admin.session_actor($1)", [hashSession(token)]);
  return rows[0] ?? null;
}

export async function requirePageActor(locale: Locale) {
  const actor = await getActor();
  if (!actor) redirect(`/${locale}/login`);
  return actor;
}

export function requireApproval(actor: Actor) {
  if (!actor.can_approve) throw new HttpError(403, "FORBIDDEN", "Approval permission is required.");
}
