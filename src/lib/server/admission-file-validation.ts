import "server-only";
import { createHash } from "node:crypto";
import { HttpError } from "./database";
import { admissionChunkBytes } from "@/lib/admission-file-policy";
import type { NoticeDocumentType } from "@/lib/notice-file-policy";

export const sha256 = (value: Uint8Array) => createHash("sha256").update(value).digest("hex");

export function validateFilename(filename: string) {
  const normalized = filename.normalize("NFC").trim();
  if (!normalized || normalized === "." || normalized === ".." || /[\p{Cs}\u0000-\u001f\u007f/\\:\u202a-\u202e\u2066-\u2069]/u.test(normalized)) {
    throw new HttpError(400, "INVALID_REQUEST", "Use a safe document filename.");
  }
  return normalized;
}

export async function readChunk(request: Request) {
  if (request.headers.get("content-type") !== "application/octet-stream" || !request.body) {
    throw new HttpError(400, "INVALID_REQUEST", "A binary chunk is required.");
  }
  const declared = request.headers.get("content-length");
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > admissionChunkBytes)) {
    throw new HttpError(413, "INVALID_REQUEST", "The chunk is too large.");
  }
  const reader = request.body.getReader();
  const parts: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      bytes += next.value.byteLength;
      if (bytes > admissionChunkBytes) {
        await reader.cancel();
        throw new HttpError(413, "INVALID_REQUEST", "The chunk is too large.");
      }
      parts.push(next.value);
    }
  } finally {
    reader.releaseLock();
  }
  const content = Buffer.concat(parts, bytes);
  if (!bytes || (declared && Number(declared) !== bytes) || sha256(content) !== request.headers.get("X-Content-SHA256")) {
    throw new HttpError(400, "INVALID_REQUEST", "The chunk size or checksum does not match.");
  }
  return content;
}

export function matchesSignature(content: Buffer, mime: NoticeDocumentType) {
  const starts = (value: string) => content.subarray(0, value.length).equals(Buffer.from(value, "ascii"));
  switch (mime) {
    case "application/pdf":
      return starts("%PDF-") && content.subarray(Math.max(0, content.length - 1024)).toString("ascii").trimEnd().endsWith("%%EOF");
    case "image/jpeg":
      return content.length >= 4 && content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff
        && content[content.length - 2] === 0xff && content[content.length - 1] === 0xd9;
    case "image/png":
      return content.length >= 20 && content.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
        && content.subarray(-12, -8).equals(Buffer.alloc(4)) && content.subarray(-8, -4).toString("ascii") === "IEND";
    case "image/webp":
      return content.length >= 12 && starts("RIFF") && content.subarray(8,12).toString("ascii") === "WEBP"
        && content.readUInt32LE(4) === content.length - 8;
    case "image/gif":
      return content.length >= 14 && (starts("GIF87a") || starts("GIF89a"))
        && content.readUInt16LE(6) > 0 && content.readUInt16LE(8) > 0 && content.at(-1) === 0x3b;
  }
}

export function safeDisposition(filename: string) {
  const fallback = filename.replace(/[^a-zA-Z0-9._-]/g, "_") || "document";
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(filename).replace(/['()*]/g, char => "%" + char.charCodeAt(0).toString(16).toUpperCase())}`;
}
