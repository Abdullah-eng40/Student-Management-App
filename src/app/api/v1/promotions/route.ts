import { apiRoute, readBody, readIdempotencyKey } from "@/lib/server/admissions-api";
import { approvePromotion, previewPromotion, promotionSchema } from "@/lib/server/promotions";

export const POST = apiRoute(async (request, actor, requestId) => {
  const input = await readBody(request, promotionSchema);
  return input.action === "preview"
    ? previewPromotion(actor, input, requestId)
    : approvePromotion(actor, input, readIdempotencyKey(request), requestId);
});
