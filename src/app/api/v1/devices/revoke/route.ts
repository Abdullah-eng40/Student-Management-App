import { apiRoute,readBody } from "@/lib/server/admissions-api";
import { deviceIdSchema } from "@/lib/offline/contracts";
import { revokeDevice } from "@/lib/server/offline-sync";

export const POST=apiRoute(async(request,actor,requestId)=>{
  const input=await readBody(request,deviceIdSchema);
  return revokeDevice(actor,input.deviceId,requestId);
},"session");
