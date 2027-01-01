import { apiRoute, readId } from "@/lib/server/admissions-api";
import { readNoticeLog } from "@/lib/server/announcements";
import { HttpError } from "@/lib/server/database";

export const GET = apiRoute(async (request, actor, requestId) => {
  const query = new URL(request.url).searchParams;
  const view = query.get("view");
  if (view !== "events" && view !== "export") throw new HttpError(400, "INVALID_REQUEST", "Choose a notice log view.");
  return readNoticeLog(actor, readId(query.get("noticeId")), view, requestId, query.has("after") ? readId(query.get("after")) : undefined);
}, "announcements");
