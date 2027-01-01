import { z } from "zod";

export const scopeSchema = z.object({
 schoolId:z.uuid(), campusId:z.uuid(), actorId:z.uuid(), deviceId:z.uuid(), role:z.string().min(1).max(64),
});
export const workspaceScopeSchema = scopeSchema.omit({deviceId:true});
export type WorkspaceScope = z.infer<typeof workspaceScopeSchema>;
export const leaseSchema = z.object({ issuedAt:z.number().int(), expiresAt:z.number().int() });
export const deviceSchema = z.object({scope:scopeSchema,lease:leaseSchema,serverTime:z.number().int()});
export const enrollSchema = z.object({deviceId:z.uuid(),personal:z.literal(true)}).strict();
export const deviceIdSchema = z.object({deviceId:z.uuid()}).strict();
export const cursorSchema = z.string().regex(/^(0|[1-9][0-9]{0,18})$/).refine(value=>BigInt(value)<=BigInt("9223372036854775807"));
export const noticeProjection = z.object({
  id:z.uuid(),title:z.string().min(1).max(150),description:z.string().max(5000),
  expiresAt:z.iso.datetime({offset:true}),status:z.literal("published"),
});
export const journalChange = z.object({
  cursor:cursorSchema,entityId:z.uuid(),version:z.number().int().positive(),
  notice:noticeProjection.nullable(),
});
export const pullSchema = z.object({
  device:deviceSchema, cursor:cursorSchema, more:z.boolean(), reset:z.boolean(),
  changes:z.array(journalChange).max(100),
});
export type TrustedDevice = z.infer<typeof deviceSchema>;
export type CachedNotice = z.infer<typeof noticeProjection>;
export type PullPage = z.infer<typeof pullSchema>;
export function sameWorkspace(a:WorkspaceScope,b:WorkspaceScope) {
  return a.schoolId===b.schoolId && a.campusId===b.campusId && a.actorId===b.actorId && a.role===b.role;
}
export function workspaceKey(scope:WorkspaceScope) {
  return JSON.stringify([scope.schoolId,scope.campusId,scope.actorId,scope.role]);
}
