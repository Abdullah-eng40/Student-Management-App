import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isLocale } from "@/lib/i18n/routing";
import { checkOrigin } from "@/lib/server/admissions-api";
import { database } from "@/lib/server/database";
import { hashSession, sessionCookie } from "@/lib/server/session";
import { authenticatePassword, signInConfigured } from "@/lib/server/supabase-auth";

const credentials = z.object({ email: z.email().max(254).transform((email) => email.toLowerCase()), password: z.string().min(1).max(1024) });

export async function POST(request: Request) {
  try { checkOrigin(request); }
  catch { return new Response("Request origin is not permitted.", { status: 403, headers: { "Cache-Control": "no-store" } }); }

  const origin = process.env.APP_ORIGIN ?? "http://localhost:3000";
  let locale = "en";
  function send(path: string) {
    return NextResponse.redirect(new URL(`/${locale}/${path}`, origin), { status: 303, headers: { "Cache-Control": "private, no-store" } });
  }
  try {
    const fields = await request.formData();
    const requestedLocale = fields.get("locale");
    if (typeof requestedLocale === "string" && isLocale(requestedLocale)) locale = requestedLocale;
    const input = credentials.safeParse({ email: fields.get("email"), password: fields.get("password") });
    if (!signInConfigured()) return send("login?unavailable=1");
    if (!input.success) return send("login?failed=1");
    const identity = await authenticatePassword(input.data.email, input.data.password);
    if (!identity) return send("login?failed=1");

    const duration = Number(process.env.APP_SESSION_HOURS ?? "12");
    if (!Number.isInteger(duration) || duration < 1 || duration > 24) return send("login?unavailable=1");
    const token = randomBytes(32).toString("base64url");
    const { rows: [result] } = await (await database()).query<{ created: boolean }>(
      "select school_admin.start_session($1, $2, $3) as created", [identity, hashSession(token), duration],
    );
    if (!result?.created) return send("login?failed=1");
    const response = send("admissions");
    response.cookies.set(sessionCookie, token, {
      httpOnly: true, sameSite: "lax", path: "/", secure: new URL(origin).protocol === "https:", maxAge: duration * 3_600,
    });
    return response;
  } catch {
    return send("login?unavailable=1");
  }
}
