import { z } from "zod";
import { mutationSchema,type MutationResult } from "./contracts";
export const outboxEntrySchema=z.object({
 mutation:mutationSchema,state:z.enum(["queued","syncing","retry","blocked","conflict","needs-auth","forbidden","acknowledged"]),
 tries:z.number().int().nonnegative(),nextAttemptAt:z.number().int().nonnegative(),createdAt:z.number().int(),
 outcome:z.object({noticeId:z.uuid()}).optional(),
});
export type OutboxEntry=z.infer<typeof outboxEntrySchema>;
export function eligible(entries:OutboxEntry[],now:number){
 const posted=new Set(entries.filter(e=>e.state==="acknowledged").map(e=>e.mutation.mutationId));
 return entries.filter(e=>["queued","retry","syncing","needs-auth"].includes(e.state)&&e.nextAttemptAt<=now
   &&e.mutation.prerequisites.every(id=>posted.has(id))).sort((a,b)=>a.mutation.sequence-b.mutation.sequence).slice(0,20);
}
export function transition(entry:OutboxEntry,result:MutationResult,now:number,random=Math.random()):OutboxEntry{
 if(entry.mutation.mutationId!==result.mutationId)throw new Error("Unexpected mutation response.");
 const tries=entry.tries+1;
 const delay=Math.min(300_000,1000*2**Math.min(tries,8))+Math.floor(random*1000);
 return {...entry,state:result.state,tries,nextAttemptAt:result.state==="retry"?now+delay:0,
   outcome:result.state==="acknowledged"?result.outcome:entry.outcome};
}
export function pendingCount(entries:OutboxEntry[]){return entries.filter(e=>e.state!=="acknowledged").length;}
