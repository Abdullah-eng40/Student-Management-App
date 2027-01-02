import { apiRoute } from "@/lib/server/admissions-api";
import { readCampusOverview } from "@/lib/server/tenancy";

export const GET = apiRoute((_request, actor) => readCampusOverview(actor), "tenant:manage");\n