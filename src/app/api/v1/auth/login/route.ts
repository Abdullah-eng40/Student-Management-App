import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isLocale } from "@/lib/i18n/routing";
import { checkOrigin } from "@/lib/server/admissions-api";
import { database } from "@/lib/server/database";
import { configuredAppOrigin, getSessionHash, hashSession, sessionCookie, sessionCookieOptions } from "@/lib/server/session";
import { authenticatePassword, signInConfigured } from "@/lib/supabase/server";

const credentials = z.object({ email: z.email().max(254).transform((email) => email.toLowerCase()), password: z.string().min(1).max(1024) });

export async function POST(request: Request) {
  try { checkOrigin(request); }
  catch { return new Response("Request origin is not permitted.", { status: 403, headers: { "Cache-Control": "no-store" } }); }

  const origin = configuredAppOrigin();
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
    // Use the database clock before provider authentication. A concurrent credential
    // change fences this login even if the provider accepted the older password.
    const { rows: [attempt] } = await (await database()).query<{ started: string }>(
      "select clock_timestamp()::text as started",
    );
    if (!attempt) return send("login?unavailable=1");
    const identity = await authenticatePassword(input.data.email, input.data.password);
    if (!identity) return send("login?failed=1");

    const duration = Number(process.env.APP_SESSION_HOURS ?? "12");
    if (!Number.isInteger(duration) || duration < 1 || duration > 24) return send("login?unavailable=1");
    const token = randomBytes(32).toString("base64url");
    const previousHash = await getSessionHash();
    const connection = await (await database()).connect();
    try {
      await connection.query("begin");
      const { rows: [result] } = await connection.query<{ created: boolean }>(
        "select school_admin.start_verified_session($1, $2, $3, $4) as created", [identity, hashSession(token), duration, attempt.started],
      );
      if (!result?.created) {
        await connection.query("rollback");
        return send("login?failed=1");
      }
      if (previousHash) await connection.query("select school_admin.revoke_session($1)", [previousHash]);
      await connection.query("commit");
    } catch (error) {
      await connection.query("rollback");
      throw error;
    } finally {
      connection.release();
    }
    const response = send("settings");
    response.cookies.set(sessionCookie, token, { ...sessionCookieOptions(), maxAge: duration * 3_600 });
    return response;
  } catch {
    return send("login?unavailable=1");
  }
}
