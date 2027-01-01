import { apiRoute, readId } from "@/lib/server/admissions-api";
import { saveAdmissionChunk } from "@/lib/server/admission-files";
import { readChunk } from "@/lib/server/admission-file-validation";
import { HttpError } from "@/lib/server/database";
export const dynamic = "force-dynamic";
export async function POST(request: Request, context: {params: Promise<{id:string}>}) {
  return apiRoute(async (req,actor)=>{
    const index=new URL(req.url).searchParams.get("index");
    if(index===null || !/^[0-5]$/.test(index)) throw new HttpError(400,"INVALID_REQUEST","Invalid chunk index.");
    return saveAdmissionChunk(actor,readId((await context.params).id),Number(index),await readChunk(req));
  }, "private-files")(request);
}
