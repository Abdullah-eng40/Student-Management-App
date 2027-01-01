import { apiRoute, readId } from "@/lib/server/admissions-api";
import { listEnrollments } from "@/lib/server/admissions-data";

export const GET = apiRoute((request, actor) => listEnrollments(actor, readId(new URL(request.url).searchParams.get("studentId"))), "student-records");
