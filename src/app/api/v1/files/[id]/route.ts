import { apiRoute, readId } from "@/lib/server/admissions-api";
import { serveAdmissionFile } from "@/lib/server/admission-files";
export const dynamic = "force-dynamic";
export async function GET(request: Request,context: {params: Promise<{id:string}>}) {
  return apiRoute(async(req,actor)=>serveAdmissionFile(actor,readId((await context.params).id),req), "private-files")(request);
}
export const HEAD = GET;
