import "server-only";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authEmailFlowsEnabled, requestManagedRecovery, updateManagedPassword, verifyManagedEmailCode } from "@/lib/supabase/server";
import { isLocale } from "@/lib/i18n/routing";
import { checkOrigin } from "./admissions-api";
import { database } from "./database";
import { configuredAppOrigin, sessionCookie, sessionCookieOptions } from "./session";

const address = z.email().max(254).transform(value => value.toLowerCase());
const recoveryForm = z.object({ email: address });
const changeForm = recoveryForm.extend({
  code: z.string().regex(/^[0-9]{6,10}$/),
  purpose: z.enum(["recovery", "invite"]),
  password: z.string().min(8).max(1024),
  confirmation: z.string().min(8).max(1024),
}).refine(value => value.password === value.confirmation);

export async function handleAuthEmailForm(request: Request, action: "recovery" | "password") {
  const headers = { "Cache-Control": "private, no-store" };
  try { checkOrigin(request); }
  catch { return new Response("Request origin is not permitted.", { status: 403, headers }); }
  if (!authEmailFlowsEnabled()) return new Response("Account email flows are unavailable.", { status: 404, headers });
  let locale = "en";
  const send = (path: string) => NextResponse.redirect(new URL(`/${locale}/${path}`, configuredAppOrigin()), { status: 303, headers });
  try {
    if (Number(request.headers.get("content-length")) > 8192) return send("account?failed=1");
    const fields = await request.formData();
    const requestedLocale = fields.get("locale");
    if (typeof requestedLocale === "string" && isLocale(requestedLocale)) locale = requestedLocale;
    if (action === "recovery") {
      const parsed = recoveryForm.safeParse({ email: fields.get("email") });
      if (!parsed.success) return send("account?failed=1");
      await requestManagedRecovery(parsed.data.email);
      return send("account?sent=1");
    }
    const parsed = changeForm.safeParse({
      email: fields.get("email"), code: fields.get("code"), purpose: fields.get("purpose"),
      password: fields.get("password"), confirmation: fields.get("confirmation"),
    });
    if (!parsed.success) return send("account?failed=1");
    const { email, code, purpose, password } = parsed.data;
    const verified = await verifyManagedEmailCode(email, code, purpose);
    if (!verified) return send("account?failed=1");
    const db = await database();
    const changeId = randomUUID();
    const { rows: [started] } = await db.query<{ ok: boolean }>(
      "select school_admin.begin_credential_change($1,$2) as ok", [verified.identity, changeId],
    );
    if (!started?.ok) return send("account?failed=1");
    // The barrier is committed before contacting Auth. An ambiguous provider
    // result stays blocked; operator reconciliation must not guess the outcome.
    await updateManagedPassword(verified.identity, verified.token, password);
    const { rows: [finished] } = await db.query<{ ok: boolean }>(
      "select school_admin.finish_credential_change($1,$2) as ok", [verified.identity, changeId],
    );
    if (!finished?.ok) return send("account?unavailable=1");
    const response = send("login?reset=1");
    response.cookies.set(sessionCookie, "", { ...sessionCookieOptions(), maxAge: 0 });
    return response;
  } catch {
    return send("account?unavailable=1");
  }
}
