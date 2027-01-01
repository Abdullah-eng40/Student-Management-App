import { apiRoute,readId } from "@/lib/server/admissions-api";
import { pullChanges } from "@/lib/server/offline-sync";

export const GET=apiRoute((request,actor)=>{
  const query=new URL(request.url).searchParams;
  return pullChanges(actor,readId(query.get("deviceId")),query.get("cursor")??"0",query.has("snapshotAfter")?readId(query.get("snapshotAfter")):undefined);
},"session");
