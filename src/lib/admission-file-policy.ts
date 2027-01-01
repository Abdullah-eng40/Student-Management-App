// Conservative Admissions document policy; do not extend to notices/results.
export const admissionDocumentMaxBytes = 5_242_880;
export const admissionChunkBytes = 2_097_152;
export const admissionDocumentTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;
export type AdmissionDocumentType = (typeof admissionDocumentTypes)[number];
export const admissionDocumentAccept = admissionDocumentTypes.join(",");
