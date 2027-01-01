import { z } from "zod";
import { noticeCommand, noticeStatuses } from "@/lib/announcements-policy";
import { apiRoute, readBody, readId, readIdempotencyKey } from "@/lib/server/admissions-api";
import { listNotices, readNotice, writeNotice } from "@/lib/server/announcements";

export const GET = apiRoute(async (request, actor) => {
  const query = new URL(request.url).searchParams;
  if (query.has("id")) return readNotice(actor, readId(query.get("id")));
  const { items } = await listNotices(actor, {
    active: query.get("view") === "active",
    search: query.get("q")?.trim().slice(0, 100),
    status: z.enum(noticeStatuses).safeParse(query.get("status")).data,
    after: query.has("after") ? readId(query.get("after")) : undefined,
  });
  return items;
}, "announcements");

export const POST = apiRoute(async (request, actor, requestId) =>
  writeNotice(actor, await readBody(request, noticeCommand), readIdempotencyKey(request), requestId), "announcements");
