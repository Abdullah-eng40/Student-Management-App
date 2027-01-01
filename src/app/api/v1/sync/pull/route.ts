import { apiRoute,readId } from "@/lib/server/admissions-api";
import { pullChanges,pullOfflineCatalog,pullOfflineRoster } from "@/lib/server/offline-sync";

export const GET=apiRoute(async(request,actor)=>{
  const query=new URL(request.url).searchParams;
  const device = readId(query.get("deviceId"));
  if(query.get("projection")==="catalog")return pullOfflineCatalog(actor,device,query.get("date"));
  if(query.get("projection")==="roster")return pullOfflineRoster(actor,device,readId(query.get("classId")));
  return pullChanges(actor,device,query.get("cursor")??"0",query.has("snapshotAfter")?readId(query.get("snapshotAfter")):undefined);
},"session");
