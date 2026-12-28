# ID cards, QR gate and optional staff hardware

**Priority** P1/P2 gated. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.2, §5.5, §5.9 and §7.1–7.2.

## Entry points and boundaries

`/cards`, management gate station; `/api/v1/gate-events` and scoped card issue/revoke endpoints.

Put only limited non-sensitive fields and opaque revocable tokens on cards. Grant camera on an approved scanner route only. Any staff hardware requires consent/privacy review and configured retention.

## Requirements

- **FR-STU-007**. Print individual/batch student ID cards with authorized school branding and revocable opaque QR/barcode. Use the same limited model for staff cards under FR-INV-003.
- **FR-ATT-005**. Check in/out by school/campus and mode, handle stale/unknown cards, dedupe repeated reads by event/device, and offer keyboard scanner and manual lookup.
- **FR-ATT-006**. Optionally import approved staff hardware event ID/time only after customer, hardware and local privacy validation. Keep raw templates and children's biometric functionality outside the release.

## Offline policy

Approved gate events queue for validation. Recheck token and scope on replay.

## Acceptance scenarios

1. **Unit and browser**. Inspect printed fields and code payload for no balances, phone, address or raw identity. Revoked/reissued and wrong-campus scans show exception. Repeated and offline events dedupe.
2. **Browser and integration**. Camera is granted only on the approved route, manual and keyboard inputs function, and optional staff connector is disabled until approved. Connector fixture stores timestamps/event IDs and applies retention.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
