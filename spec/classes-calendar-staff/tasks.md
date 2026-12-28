# Classes, calendar, subjects and staff assignments tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add pgtap and integration coverage. Reject case/space duplicate grades in the same scope and invalid cross-campus references. Race class archive against assignment and verify neither state creates an orphan.
- [ ] T03. Add unit and browser coverage. An inactive historical assignment remains queryable but leaves the active count. A school-local holiday is reflected in authorized calendar views.
- [ ] T04. Add api coverage. Academic coordinator can read authorized assignment fields but receives a denied response for private staff documents outside explicit grants.
- [ ] T05. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Add shared calendar/catalog and staff assignment migrations and normalized constraints.
- [ ] F02. Build scoped CRUD/archive services and paginated lists. Cooperate with student-records migrations on the enrollment foreign key and concurrency guard.
- [ ] F03. Connect calendar and staff availability to timetable, attendance and academic modules.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
