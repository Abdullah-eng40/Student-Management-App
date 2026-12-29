# Admissions, promotion and transfer certificates tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [x] T02. Add API and pgTAP coverage. Race repeated admission conversion requests. Verify one new stable student and enrollment. Reject conversion from rejected status or stale duplicate match.
- [x] T03. Add browser and integration coverage. Preview mixed cohort rollover with repeat/hold/graduation/unmapped cases. Only approved rows move, past enrollments remain and certificates match the effective transfer.
- [ ] T04. Run the new tests and record expected failures for the behaviors still missing.

The test fixtures define both schools, campus/actor scopes and the synthetic admissions, rollover and certificate data. T01 still needs real isolated seed and session provisioning from the tenancy and roster prerequisites.

The anonymous checks reached the production-mode scaffold. Admissions conversion and rollover preview returned 404 where Vitest expected an API 401. Chromium stayed on `/en/admissions` instead of redirecting to `/en/login`. The authenticated API and browser scenarios need the feature routes and seeded sessions. The pgTAP assertions need an initialized local Supabase database and the admissions/enrollment migrations. Keep T04 open until those tests can run.

## Feature work

- [ ] F01. Add admissions state transitions and immutable history, operation receipts and promotion job records.
- [ ] F02. Build intake search, accepted conversion, promotion preview and approval, then scoped certificate/letter templates.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
