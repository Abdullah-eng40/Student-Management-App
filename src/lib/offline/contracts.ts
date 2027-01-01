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
  changes:z.array(journalChange).max(100),snapshotAfter:z.uuid().optional(),
});
export type TrustedDevice = z.infer<typeof deviceSchema>;
export type CachedNotice = z.infer<typeof noticeProjection>;
export type PullPage = z.infer<typeof pullSchema>;
export const maxOfflineRosterSize = 500;
export const rosterProjection = z.object({
  classId: z.uuid(), label: z.string().min(1), savedAt: z.number().int().nonnegative(),
  students: z.array(z.object({ id: z.uuid(), name: z.string().min(1), admissionNo: z.string().min(1) })).max(maxOfflineRosterSize),
});
export const rosterPullSchema = z.object({ device: deviceSchema, roster: rosterProjection });
export type CachedRoster = z.infer<typeof rosterProjection>;
export const maxOfflineCatalogSize = 100;
export const catalogProjection = z.strictObject({
  date: z.iso.date(), timezone: z.string().min(1).max(100), savedAt: z.number().int().nonnegative(),
  working: z.boolean().nullable(), override: z.string().min(1).max(120).nullable(),
  classes: z.array(z.strictObject({ id: z.uuid(), name: z.string().min(1).max(120), year: z.string().min(1).max(120) }))
    .max(maxOfflineCatalogSize),
});
export const catalogPullSchema = z.strictObject({ device: deviceSchema, catalog: catalogProjection });
export type CachedCatalog = z.infer<typeof catalogProjection>;
export const draftPayload=z.strictObject({title:z.string().trim().min(1).max(150),description:z.string().trim().min(1).max(5000),expiresAt:z.iso.datetime({offset:true})});
export const mutationSchema=z.strictObject({mutationId:z.uuid(),entityId:z.uuid(),operation:z.literal("notice.createDraft"),baseVersion:z.literal(0),sequence:z.number().int().positive(),prerequisites:z.array(z.uuid()).max(20),payload:draftPayload});
export const pushSchema=z.strictObject({deviceId:z.uuid(),mutations:z.array(mutationSchema).min(1).max(20)}).refine(v=>new Set(v.mutations.map(m=>m.mutationId)).size===v.mutations.length);
export const mutationResultSchema=z.discriminatedUnion("state",[
 z.object({mutationId:z.uuid(),state:z.literal("acknowledged"),outcome:z.object({noticeId:z.uuid()})}),
 z.object({mutationId:z.uuid(),state:z.enum(["blocked","conflict","retry","needs-auth","forbidden"])}),
]);
export type SyncMutation=z.infer<typeof mutationSchema>;
export type MutationResult=z.infer<typeof mutationResultSchema>;
export function sameWorkspace(a:WorkspaceScope,b:WorkspaceScope) {
  return a.schoolId===b.schoolId && a.campusId===b.campusId && a.actorId===b.actorId && a.role===b.role;
}
export function workspaceKey(scope:WorkspaceScope) {
  return JSON.stringify([scope.schoolId,scope.campusId,scope.actorId,scope.role]);
}
