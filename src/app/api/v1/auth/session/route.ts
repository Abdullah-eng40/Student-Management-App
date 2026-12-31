import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { apiRoute, readBody } from "@/lib/server/admissions-api";
import { actorForHash } from "@/lib/server/database";
import { hashSession, sessionCookie, sessionCookieOptions } from "@/lib/server/session";
import { describeSession, rotateScope, scopeCommand } from "@/lib/server/tenancy";

export const GET = apiRoute((_request, actor) => describeSession(actor), "session");

export const POST = apiRoute(async (request, actor, requestId) => {
  const scope = await readBody(request, scopeCommand);
  const token = randomBytes(32).toString("base64url");
  const hash = hashSession(token);
  await rotateScope(actor, hash, scope);
  const nextActor = await actorForHash(hash);
  const data = nextActor ? await describeSession(nextActor) : null;
  const response = NextResponse.json({ data, meta: { requestId } }, { headers: { "Cache-Control": "private, no-store" } });
  response.cookies.set(sessionCookie, token, sessionCookieOptions());
  return response;
}, "session");
