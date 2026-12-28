# Diary, homework, question bank and content tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add api and browser coverage. Publish diary only to authorized class and reject mismatched subject/date. Record missing/unpublished diary separately from completed tests.
- [ ] T03. Add unit and api coverage. Flag duplicate bank item and out-of-bounds marks/difficulty. Printing student paper excludes answer key and cross-tenant questions. Audit explicit approval before publication.
- [ ] T04. Add api coverage. Content defaults gated. Reject unauthorized link/file/media and enforce scoped withdrawal and retention.
- [ ] T05. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Build diary lifecycle and test/diary overview from the scheduling service.
- [ ] F02. Add licensed bank, constrained paper builder and separated print views.
- [ ] F03. Gate approved resource metadata and file/link workflows behind entitlement and reviewed retention.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
