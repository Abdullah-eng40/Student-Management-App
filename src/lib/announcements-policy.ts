import { z } from "zod";

export const noticeStatuses = ["draft", "scheduled", "published", "withdrawn", "expired"] as const;
export type NoticeStatus = typeof noticeStatuses[number];

const audience = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("school") }),
  z.strictObject({ type: z.literal("campus"), campusId: z.uuid() }),
  z.strictObject({ type: z.literal("class"), campusId: z.uuid(), classId: z.uuid() }),
  z.strictObject({ type: z.literal("section"), campusId: z.uuid(), classId: z.uuid(), sectionId: z.uuid() }),
]);

const draftFields = {
  title: z.string().trim().min(1).max(150),
  description: z.string().trim().min(1).max(5_000),
  audience,
  expiresAt: z.iso.datetime({ offset: true }),
};

const draftSchema = z.strictObject(draftFields);
export type NoticeAudience = z.infer<typeof audience>;

export function validateNoticeDraft(input: unknown, now: Date) {
  return draftSchema.refine(draft => Date.parse(draft.expiresAt) > now.getTime(), "Expiry must be in the future.").safeParse(input);
}

export const noticeCommand = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("create"), ...draftFields }),
  z.strictObject({ action: z.literal("edit"), noticeId: z.uuid(), version: z.number().int().positive(), ...draftFields }),
  z.strictObject({ action: z.literal("publish"), noticeId: z.uuid(), version: z.number().int().positive(), publishAt: z.iso.datetime({ offset: true }).optional() }),
  z.strictObject({ action: z.literal("withdraw"), noticeId: z.uuid() }),
]);
