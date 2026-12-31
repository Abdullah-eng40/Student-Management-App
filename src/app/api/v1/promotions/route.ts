import { apiRoute, readBody, readId, readIdempotencyKey } from "@/lib/server/admissions-api";
import { approvePromotion, previewPromotion, promotionSchema, promotionSources } from "@/lib/server/promotions";

export const GET = apiRoute(async (request, actor) => {
  return promotionSources(actor, readId(new URL(request.url).searchParams.get("sourceYearId")));
});

export const POST = apiRoute(async (request, actor, requestId) => {
  const input = await readBody(request, promotionSchema);
  return input.action === "preview"
    ? previewPromotion(actor, input, requestId)
    : approvePromotion(actor, input, readIdempotencyKey(request), requestId);
});
