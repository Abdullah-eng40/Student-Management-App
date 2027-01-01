import { randomUUID } from "node:crypto";
import { campuses, classes, origin } from "../admissions-promotion/fixtures";

export { campuses, classes, origin };

export const announcements = "/api/v1/announcements";
export const noticeLogs = "/api/v1/notices";
export const noticeJobs = "/api/v1/internal/jobs/announcements";
export const maxNoticeBytes = 12_582_912;
export const chunkBytes = 2_097_152;
export const oneMinute = 60_000;

export function campusDraft(title: string, expiresAt = new Date(Date.now() + 30 * oneMinute).toISOString()) {
  return {
    action: "create",
    title,
    description: "Synthetic announcement test content",
    audience: { type: "campus", campusId: campuses.a1.campusId },
    expiresAt,
  };
}

export function mutation(command: object) {
  return { data: command, headers: { Origin: origin, "Idempotency-Key": randomUUID() } };
}
