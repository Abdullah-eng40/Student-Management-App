# Trusted offline projection, outbox and sync

**Priority** P0. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §7.1–7.2, §8 and §13.

## Entry points and boundaries

`/settings/sync`, `/api/v1/sync/push`, `/sync/pull`, `/sync/status` and `/devices/revoke`.

Use school/actor/device partitions and approved device enrollment, a configurable lease with proposed 24-hour default, AES-GCM protected sensitive local data and a passphrase-wrapped key. Keep keys in memory while unlocked and minimize cached fields.

## Requirements

- **Device trust**. Enroll online, default shared devices offline-disabled, enforce lease and revocation, lock keys and safely handle pending work during logout, role/scope switches and quota failures.
- **Mutation ordering**. Commit local projection/outbox atomically, record operation ID and dependencies/base version, use one foreground runner across tabs, bounded stable batches and health/focus/reconnect/manual triggers. Background Sync is optional.
- **Server convergence**. Fingerprint replay, persist business/audit/change receipt atomically, retry network errors, require auth on expiry, reject forbidden and flag conflicts. Pull a paginated monotonic commit-order journal, atomic apply, tombstones and rebase.
- **Sync diagnostics**. Show last successful sync, statuses, per-entity pause/retry, dependencies, conflicts, safe recent history and device storage information. Use stale labels for offline reports.

## Offline policy

Enable only enrolled/authorized sensitive projections per workflow. Privileged writes, gateway settlement and final publication stay online.

## Acceptance scenarios

1. **Browser and unit**. Reload a trusted partition, fail wrong passphrase/expired lease/clock skew, ensure previous school cannot be unlocked by the next actor and warn when writes would be stranded.
2. **Integration and pgTAP**. Reproduce lost ACK, duplicate mutation changed payload, class→enrollment→invoice→cash and file→publication prerequisites, cross-tab race, revocation and rebase after cursor retention; no duplicates or resurrected tombstones.
3. **Browser**. Simulate storage denial/quota and pause; surface actionable blocked items, retry network failures and preserve unresolved local edits after pulling a concurrent change.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
