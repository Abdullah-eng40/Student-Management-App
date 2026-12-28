# Operations, audit, durable jobs and recovery

**Priority** P0/P1. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.10, §6–9, §11–13 and Annex A.

## Entry points and boundaries

`/settings/sync`, `/audit`, scoped backend readiness and `/api/v1/internal/jobs/*`; process-only `/api/v1/health`.

Authorize maintenance jobs with narrowly scoped identity and access to their domain only. Log actor, scope, action, resource, request, reason, safe change metadata and approval. Never persist secrets or unnecessary PII in diagnostics.

## Requirements

- **FR-OPS-001**. Provide read-only scoped backend health, devices/revoke, last sync, pending and pause/retry, conflict queue, 100 safe history entries and quota. Define tenant export/restore and maintenance runbooks.
- **Auditable jobs**. Shared durable claim/lease/retry/backoff/dead-letter for invoice generation, delivery, expiry, exports, cleanup and settlement reconciliation.
- **Recoverability**. Separately back up database and private object storage. Restore together in isolated staging and record recovery objectives, discrepancies and approvals. Test two-tenant isolation and pilot load baselines prior to live use.

## Offline policy

View minimal local diagnostics. Server restoration, cleanup and permission changes require verified online scope.

## Acceptance scenarios

1. **pgTAP and integration**. Race job claims, simulate worker crash then expired lease, retry and converge to one result. Reject wrong worker identity and verify finance audit immutability.
2. **Browser and API**. Expose only scoped liveness/readiness and safe 100-event sync log with pause/retry controls. Redact keys, raw credentials and uploaded content from audit and health.
3. **Staging recovery**. Restore database plus private objects to isolated environment. Compare counts, tenant isolation, file checksums, journal cursor, finance fixture, RPO/RTO and support/runbook gate.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
