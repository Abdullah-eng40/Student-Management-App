# Announcements and notice board tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add unit and api coverage. Reject inconsistent audience, past expiry, disallowed format and 12,582,913-byte attachment. Accept supported attachment at 12,582,912 bytes.
- [ ] T03. Add browser and jobs coverage. Schedule and expire a notice while app is closed. Verify active online and cached offline feeds exclude expired/withdrawn items; unauthorized campus cannot view it.
- [ ] T04. Add api coverage. Recipient events target only verified scope, operator without publish permission cannot change state and retention export redacts unnecessary contact details.
- [ ] T05. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Add notice audience lifecycle, narrow recipient events and working expiry/cleanup jobs.
- [ ] F02. Build list, filters, drafts, review/preview, authorized publishing, notice calendar and retained export. Integrate validated file and cached metadata policy.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
