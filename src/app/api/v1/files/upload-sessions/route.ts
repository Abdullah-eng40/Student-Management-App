import { apiRoute, readBody, readId, readIdempotencyKey } from "@/lib/server/admissions-api";
import { createUploadSchema, listAdmissionFiles, listNoticeFiles, startAdmissionUpload } from "@/lib/server/admission-files";
import { requireCapability } from "@/lib/server/session";
export const dynamic = "force-dynamic";
export const GET = apiRoute((request,actor) => {
  const query = new URL(request.url).searchParams;
  if (query.has("noticeId")) return listNoticeFiles(actor, readId(query.get("noticeId")));
  requireCapability(actor, "admissions");
  return listAdmissionFiles(actor, readId(query.get("applicationId")));
}, "private-files");
export const POST = apiRoute(async (request,actor,requestId) =>
  startAdmissionUpload(actor,await readBody(request,createUploadSchema),readIdempotencyKey(request),requestId), "private-files");
