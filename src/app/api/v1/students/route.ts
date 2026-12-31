import { apiRoute } from "@/lib/server/admissions-api";
import { listStudents } from "@/lib/server/admissions-data";

export const GET = apiRoute((request, actor) => listStudents(actor, new URL(request.url).searchParams.get("admissionNo")), "roster:view");
