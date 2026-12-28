# Assessments, marks, grading and results tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add unit and api coverage. Distinguish zero, missing, exempt and absent; reject score above max, overlapping bands and stale grading versions. Check exact thresholds and allowed partial publication label.
- [ ] T03. Add browser and integration coverage. List/upload/preview/download a class result through private-files; publish then withdraw. Validate individual result ID denied outside its authorized user scope and no shared file leaks marks.
- [ ] T04. Add pgtap coverage. Reject duplicate assessment/subject/enrollment mark and concurrent unauthorized publish/mark mutation. A new grade policy preserves historical report card results.
- [ ] T05. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Deliver assessment/datesheets and P0 private class-file lifecycle first.
- [ ] F02. Add marks editor/import, grade policy engine, audited lock/publish and report card render/stream with scoped history.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
