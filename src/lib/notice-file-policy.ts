import { admissionDocumentTypes } from "./admission-file-policy";

export const noticeDocumentMaxBytes = 12_582_912;
export const noticeDocumentTypes = [...admissionDocumentTypes, "image/gif"] as const;
export type NoticeDocumentType = typeof noticeDocumentTypes[number];
