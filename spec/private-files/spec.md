# Private storage, uploads and safe streaming

**Priority** P0. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.6–5.7, §7.3, §9, §13 and Annex A.

## Entry points and boundaries

`/api/v1/files/upload-sessions`, `/files/:id/chunks`, `/files/:id/complete`, authorized GET/HEAD/Range at `/files/:id`.

Use generated private bucket paths, school/campus/entity access and safe filenames. Same-origin only. Stream exclusively authorized content with no-store and safe disposition; download Office as attachments.

## Requirements

- **Ingress contract**. Stage authenticated bounded chunks under host limit, verify order/deduplication, checksums, measured bytes, MIME and signature. Finalize metadata/reference atomically, retry orphan cleanup and enforce explicit type policies.
- **FR-EXM-004 file boundary**. Accept only PDF/JPEG/PNG/GIF/WebP at or under 5,242,880 bytes for results.
- **FR-COM-001 file boundary**. Accept only PDF/JPEG/PNG/GIF/WebP/DOC/DOCX at or under 12,582,912 bytes for notices.
- **Preview and serving**. Use a matching local PDF.js worker and authorized image/PDF preview. Reject unsafe archives, HTML and SVG. Support streaming/ranges and retention without returning storage URLs.

## Offline policy

File staging is quota/lease limited and encrypted if approved. Final uploads/publication require online access.

## Acceptance scenarios

1. **Unit and integration**. Upload exactly 5,242,880 and 12,582,912 bytes through deployed ingress, reject each +1 byte and spoofed signatures, wrong checksum, missing chunks and expired sessions.
2. **API**. Retry identical chunk/finalization, reject changed duplicates, verify object/reference atomicity, GET/HEAD/Range denials across tenants and safe headers. Preserve original on failed replacement.
3. **Browser and jobs**. Verify same-origin PDF worker and private preview, Office downloads only and worker cleanup after crash/expiry without retaining orphan data.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
