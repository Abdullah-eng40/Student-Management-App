import { timingSafeEqual, createHash } from "node:crypto";
import { cleanExpiredAdmissionFiles } from "@/lib/server/admission-files";
export const dynamic = "force-dynamic";
const headers={"Cache-Control":"private, no-store"};
const digest=(value:string)=>createHash("sha256").update(value).digest();
export async function POST(request: Request) {
  const secret=process.env.CRON_SECRET?.trim();
  if(!secret || !timingSafeEqual(digest(request.headers.get("Authorization")??""),digest(`Bearer ${secret}`))) {
    return Response.json({error:"Forbidden"},{status:403,headers});
  }
  try { return Response.json(await cleanExpiredAdmissionFiles(),{headers}); }
  catch { return Response.json({error:"Cleanup unavailable"},{status:503,headers}); }
}
