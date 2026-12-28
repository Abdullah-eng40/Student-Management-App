# Dashboards, reports and durable exports tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add unit and api coverage. Empty classrooms and zero denominators are handled, historical class survives transfer, December/January periods correct, credits and reversal totals reconcile and campus/granularity filters do not leak.
- [ ] T03. Add integration and browser coverage. CSV formula inputs, safe filenames and minimal output match displayed sums. Deny unauthorized export and downloading by foreign ID. Replay worker without duplicate final artifact.
- [ ] T04. Add performance and browser coverage. Exercise indexed paging and authorized drill-down with PRD-sized synthetic school; spreadsheet/PDF print fits, archived artifacts expire and offline figures show last sync.
- [ ] T05. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Build shared scoped aggregations and report catalogue with permission and enabled-source checks. Start with pilot roster/fees/attendance, use additional sources as they are verified.
- [ ] F02. Implement front-end filters, drill-down and scoped export workers; store artifacts through private-files and enforce expiry on download.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
