import { createHash, timingSafeEqual } from "node:crypto";
import { processDueNotices } from "@/lib/server/announcements";
import { cleanExpiredAdmissionFiles } from "@/lib/server/admission-files";
import { privateAdmissionStorageConfigured } from "@/lib/supabase/server";
import { announcementsEnabled } from "@/lib/server/session";

const headers = { "Cache-Control": "private, no-store" };
const digest = (value: string) => createHash("sha256").update(value).digest();

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || !timingSafeEqual(digest(request.headers.get("Authorization") ?? ""), digest(`Bearer ${secret}`))) {
    return Response.json({ error: "Forbidden" }, { status: 403, headers });
  }
  if (!announcementsEnabled()) return new Response(null, { status: 404, headers });
  try {
    const counts = await processDueNotices();
    if (!privateAdmissionStorageConfigured()) return Response.json(counts, { headers });
    const files = await cleanExpiredAdmissionFiles(true);
    return Response.json({ ...counts, files }, { headers });
  } catch {
    console.error("Announcement jobs could not complete.");
    return Response.json({ error: "Jobs unavailable" }, { status: 503, headers });
  }
}
