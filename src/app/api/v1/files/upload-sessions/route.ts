import { apiRoute, readBody, readId, readIdempotencyKey } from "@/lib/server/admissions-api";
import { createUploadSchema, listAdmissionFiles, startAdmissionUpload } from "@/lib/server/admission-files";
export const dynamic = "force-dynamic";
export const GET = apiRoute((request,actor) => listAdmissionFiles(actor,readId(new URL(request.url).searchParams.get("applicationId"))));
export const POST = apiRoute(async (request,actor,requestId) =>
  startAdmissionUpload(actor,await readBody(request,createUploadSchema),readIdempotencyKey(request),requestId));
