import { expect,it } from "vitest";
import { eligible, transition, type OutboxEntry } from "@/lib/offline/queue";
const base={operation:"notice.createDraft" as const,baseVersion:0 as const,entityId:"entity",payload:{title:"Synthetic",description:"Synthetic",expiresAt:"2030-01-01T00:00:00.000Z"}};
function entry(id:string,sequence:number,prerequisites:string[]=[]):OutboxEntry{
 return {mutation:{...base,mutationId:id,sequence,prerequisites},state:"queued",tries:0,nextAttemptAt:0,createdAt:0};
}
it("orders only ready prerequisites and retains unresolved edits through a retry",()=>{
 const first=entry("first",1),second=entry("second",2,["first"]);
 expect(eligible([second,first],0)).toEqual([first]);
 const retry=transition(first,{mutationId:"first",state:"retry"},1000,0);
 expect(retry.mutation.payload).toEqual(first.mutation.payload);
 expect(retry.nextAttemptAt).toBeGreaterThan(1000);
 expect(eligible([retry,second],1000)).toEqual([]);
 const ack=transition(first,{mutationId:"first",state:"acknowledged",outcome:{noticeId:"notice"}},1000,0);
 expect(eligible([ack,second],1000)).toEqual([second]);
 expect(transition(second,{mutationId:"second",state:"conflict"},1000,0).mutation.payload).toEqual(second.mutation.payload);
});
