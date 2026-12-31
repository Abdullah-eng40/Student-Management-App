import { apiRoute, readBody } from "@/lib/server/admissions-api";
import { campusCommand, changeCampus, listCampuses } from "@/lib/server/tenancy";

export const GET = apiRoute((_request, actor) => listCampuses(actor), "session");
export const POST = apiRoute(async (request, actor, requestId) =>
  changeCampus(actor, await readBody(request, campusCommand), requestId), "tenant:manage");
