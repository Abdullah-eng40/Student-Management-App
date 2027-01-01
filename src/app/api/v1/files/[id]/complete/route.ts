import { apiRoute, readId } from "@/lib/server/admissions-api";
import { finalizeAdmissionUpload } from "@/lib/server/admission-files";
export const dynamic = "force-dynamic";
export async function POST(request: Request, context: {params: Promise<{id:string}>}) {
  return apiRoute(async (_req,actor,requestId)=>finalizeAdmissionUpload(actor,readId((await context.params).id),requestId), "private-files")(request);
}
