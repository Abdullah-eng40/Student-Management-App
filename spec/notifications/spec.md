# Consent-aware messaging and fee reminders

**Priority** P1/P2 gated providers. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.4, §5.7, §6 and §7.2.

## Entry points and boundaries

`/communications`; `/api/v1/templates`, `/notifications/preview`, `/notifications/jobs` and eligible reminder views.

Resolve verified contact authority, purpose and opt-outs before approval and again during dispatch. Use server-only provider credentials and rate, consent, retention and cost limits.

## Requirements

- **FR-FEE-008**. Provide overdue reminder eligibility using exact due dates, guardian contact permissions, suppression and approved templates. Protect child fee information from class-wide audiences.
- **FR-COM-002**. Support templates for reminders, receipts, absence, results, admission and notices. Preview recipients/exclusions, approve dispatch, schedule delivery, track queued/sent/failed/unknown and retry within tenant quotas.
- **FR-COM-003**. Integrate approved email/SMS/WhatsApp adapters and bounded delivery logs. Keep compatible in-app events/device subscription API for future scope; provider/push activation is gated.

## Offline policy

No external dispatch offline. Draft state can be saved only under configured preference/retention policy.

## Acceptance scenarios

1. **Unit and API**. Preview two siblings, unauthorized contact and opted-out guardian. Counts and message data reflect approved eligibility, and opted-out-after-preview is suppressed at dispatch.
2. **Worker integration**. Simulate timeout/unknown, rate limit and lost acknowledgment. Keep attempt log, do not duplicate or retry a confirmed send, and enforce quota.
3. **Browser**. Operator without approval cannot send, provider disabled remains unavailable, contacts and notices outside campus remain hidden.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
