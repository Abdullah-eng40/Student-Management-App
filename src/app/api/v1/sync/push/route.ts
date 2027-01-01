import { apiRoute,readBody } from "@/lib/server/admissions-api";
import { pushSchema } from "@/lib/offline/contracts";
import { pushChanges } from "@/lib/server/offline-sync";

export const POST=apiRoute(async(request,actor,requestId)=>{
  const input=await readBody(request,pushSchema);
  return pushChanges(actor,input.deviceId,input.mutations,requestId);
},"session");
