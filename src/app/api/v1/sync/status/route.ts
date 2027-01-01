import { apiRoute,readBody,readId } from "@/lib/server/admissions-api";
import { enrollSchema } from "@/lib/offline/contracts";
import { deviceStatus,enrollDevice } from "@/lib/server/offline-sync";

export const GET=apiRoute((request,actor)=>deviceStatus(actor,readId(new URL(request.url).searchParams.get("deviceId"))),"session");
export const POST=apiRoute(async(request,actor,requestId)=>{
  const input=await readBody(request,enrollSchema);
  return enrollDevice(actor,input.deviceId,requestId);
},"session");
