# ID cards, QR gate and optional staff hardware tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add unit and browser coverage. Inspect printed fields and code payload for no balances, phone, address or raw identity. Revoked/reissued and wrong-campus scans show exception. Repeated and offline events dedupe.
- [ ] T03. Add browser and integration coverage. Camera is granted only on the approved route, manual and keyboard inputs function, and optional staff connector is disabled until approved. Connector fixture stores timestamps/event IDs and applies retention.
- [ ] T04. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Implement scoped card issuance/revocation/token resolution and print templates.
- [ ] F02. Build authorized scanning station with manual fallback, deduplication and camera permissions policy. Review optional hardware behind entitlement and use synthetic events.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
