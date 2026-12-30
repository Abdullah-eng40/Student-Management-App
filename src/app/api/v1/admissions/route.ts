import { apiRoute, readBody, readIdempotencyKey } from "@/lib/server/admissions-api";
import { conversionSchema, convertApplication, listApplications } from "@/lib/server/admissions-data";

export const GET = apiRoute((request, actor) => listApplications(actor, new URL(request.url).searchParams.get("q") ?? ""));
export const POST = apiRoute(async (request, actor, requestId) =>
  convertApplication(actor, await readBody(request, conversionSchema), readIdempotencyKey(request), requestId));
