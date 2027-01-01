# Announcements and notice board tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [x] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [x] T02. Add unit and API tests for inconsistent audience, past expiry, disallowed format and the 12,582,912-byte attachment boundary.
- [x] T03. Add browser and jobs tests for scheduled publication and expiry with the app closed, active online and cached offline feeds, withdrawal and unauthorized campus reads.
- [x] T04. Add API tests for scoped recipient events, publication permission and retained export redaction.
- [x] T05. Run the new tests and record expected failures for the behaviors still missing.

### Test-first evidence (2027-01-01)

Run `npm.cmd run test:announcements` with Node.js 22 and Chromium. The CLI runs the Vitest/API and Chromium groups against isolated PostgreSQL and synthetic loopback fixtures. Run `npm.cmd run test:announcements -- api` or `npm.cmd run test:announcements -- browser` for either group on its own.

| Task | Observed result |
| --- | --- |
| T01 | 1 passed. The session API confirmed the registrar and approver roles in School A/Campus A1, the other campus in School A and the actor in School B. |
| T02 | 4 expected failures. Two unit cases reached the missing `announcements-policy.ts` module. Both API cases reached a `404` on the missing announcement route before the validation and upload assertions. |
| T03 | 3 expected failures. The worker request returned `404`. Chromium found neither the active feed on the signed-in route nor the sign-in redirect for an anonymous visit. |
| T04 | 1 expected failure. Creating the draft returned `404` before the authorization, recipient and export assertions. |
| T05 | 1 passed and 6 failed in Vitest/API. Both Chromium tests failed. The suite exited `1`. The existing unit suite passed 14 tests, ESLint passed and the production build passed. The default admissions suite still passed all 28 Vitest/API tests and all 12 Chromium tests. |

These checkboxes track test authoring and the first run. The expected failures leave the attachment, worker, offline, publication and export behavior unverified. Keep the feature and release verification tasks open.

## Feature work

- [ ] F01. Add notice audience lifecycle, narrow recipient events and working expiry/cleanup jobs.
- [ ] F02. Build list, filters, drafts, review/preview, authorized publishing, notice calendar and retained export. Integrate validated file and cached metadata policy.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
