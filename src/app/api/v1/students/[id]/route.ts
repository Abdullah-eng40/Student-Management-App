import { apiRoute, missingRecord, readBody, readId, readIdempotencyKey } from "@/lib/server/admissions-api";
import { readStudent } from "@/lib/server/admissions-data";
import { withdrawalCommand, withdrawStudent } from "@/lib/server/withdrawals";

export function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return apiRoute(async (_request, actor) => {
    const { id } = await context.params;
    return await readStudent(actor, readId(id)) ?? missingRecord();
  }, "roster:view")(request);
}

export function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return apiRoute(async (_request, actor, requestId) => {
    const { id } = await context.params;
    return withdrawStudent(actor, readId(id), await readBody(request, withdrawalCommand), readIdempotencyKey(request), requestId);
  })(request);
}
