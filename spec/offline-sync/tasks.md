# Trusted offline projection, outbox and sync tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add browser and unit coverage. Reload a trusted partition, fail wrong passphrase/expired lease/clock skew, ensure previous school cannot be unlocked by the next actor and warn when writes would be stranded.
- [ ] T03. Add integration and pgtap coverage. Reproduce lost ACK, duplicate mutation changed payload, class→enrollment→invoice→cash and file→publication prerequisites, cross-tab race, revocation and rebase after cursor retention; no duplicates or resurrected tombstones.
- [ ] T04. Add browser coverage. Simulate storage denial/quota and pause; surface actionable blocked items, retry network failures and preserve unresolved local edits after pulling a concurrent change.
- [ ] T05. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Add trusted device/session verification and local Dexie schema with encrypt/lock, safe migrations and one sync runner.
- [ ] F02. Implement scoped idempotency receipts and journal, versioned sync services and device/diagnostic UI.
- [ ] F03. Connect roster, attendance and cash adapters in their feature slices; exercise encryption, replay, revocation and conflict cases together.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
