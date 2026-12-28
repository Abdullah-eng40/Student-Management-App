# Consent-aware messaging and fee reminders tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add unit and api coverage. Preview two siblings, unauthorized contact and opted-out guardian. Counts and message data reflect approved eligibility, and opted-out-after-preview is suppressed at dispatch.
- [ ] T03. Add worker integration coverage. Simulate timeout/unknown, rate limit and lost acknowledgment. Keep attempt log, do not duplicate or retry a confirmed send, and enforce quota.
- [ ] T04. Add browser coverage. Operator without approval cannot send, provider disabled remains unavailable, contacts and notices outside campus remain hidden.
- [ ] T05. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Implement recipient projection, consent, templates, preview and scope-sensitive audit.
- [ ] F02. Create durable outbox linked to approval, retries and records; integrate approved sandbox adapters only after policy and cost confirmation.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
