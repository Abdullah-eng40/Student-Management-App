import { apiRoute, readBody } from "@/lib/server/admissions-api";
import { readSchool, schoolCommand, updateSchool } from "@/lib/server/tenancy";

export const GET = apiRoute((_request, actor) => readSchool(actor), "session");
export const PATCH = apiRoute(async (request, actor, requestId) =>
  updateSchool(actor, await readBody(request, schoolCommand), requestId), "tenant:manage");
