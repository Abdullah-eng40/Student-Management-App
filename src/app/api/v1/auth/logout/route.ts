import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/admissions-api";
import { sessionCookie, sessionCookieOptions } from "@/lib/server/session";
import { revokeSession } from "@/lib/server/tenancy";

export const POST = apiRoute(async (_request, actor) => {
  await revokeSession(actor.session_hash);
  const response = new NextResponse(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });
  response.cookies.set(sessionCookie, "", { ...sessionCookieOptions(), maxAge: 0 });
  return response;
}, "session");
