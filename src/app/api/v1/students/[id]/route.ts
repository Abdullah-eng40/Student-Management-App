import { apiRoute, missingRecord, readId } from "@/lib/server/admissions-api";
import { readStudent } from "@/lib/server/admissions-data";

export function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return apiRoute(async (_request, actor) => {
    const { id } = await context.params;
    return await readStudent(actor, readId(id)) ?? missingRecord();
  })(request);
}
