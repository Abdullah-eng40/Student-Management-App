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

### Implementation progress (2027-01-01)

- F01. The gated online API supports school, campus and class targets, versioned draft edits, idempotent approval, and scoped lifecycle transitions. Publication records scoped recipient events in the same transaction. The authenticated job route publishes due notices, expires notices, prunes logs under the configured retention policy and claims stale or obsolete notice uploads. Section targets remain closed until the academic catalog can verify their relationships. A production scheduler and approved retention settings remain release prerequisites.
- F02. The gated workspace supports draft creation and review, search and status filters, a publication calendar, permitted publish/schedule/withdraw actions and a minimal JSON export. Notice attachments share the existing private upload routes and support PDF, JPEG, PNG, GIF and WebP through 12 MiB. DOC/DOCX validation and authorized in-app attachment previews remain pending. The active feed excludes expired and withdrawn notices online. The cached feed depends on the trusted-device enrollment and scoped projection from `offline-sync`.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.

### Online slice evidence (2027-01-01)

- `npm.cmd run test:announcements` with the isolated Node.js 22 runner. All 8 Vitest/API tests passed. Checks included school and campus scope, anonymous and cashier denial, expired and revoked sessions, publication permission, scheduler authentication, idempotency, recipient scope, export redaction and exact 12 MiB private upload and download. The attachment test also verified approval was blocked during a pending upload and a rejected replacement did not displace the existing attachment.
- Chromium passed 2 of 3 announcements tests. The online registrar-to-approver workflow and anonymous redirect passed. The cached-feed test stopped at `/en/settings/sync`, where the trusted-device enrollment form is absent. The announcements command exited `1`.
- The production build and TypeScript compilation passed. ESLint and all 14 baseline unit tests passed. Announcements remain disabled by default.
- The shared-route regression run passed all 28 admissions Vitest/API tests and all 12 admissions Chromium tests. All 4 app-shell Chromium tests passed with announcements disabled.
