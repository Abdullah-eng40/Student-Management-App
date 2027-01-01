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

### ASSITIX branch review and online verification (2027-01-01)

Reviewed local announcements HEAD d769bc5 (three commits ahead of origin/announcements 6cc6823), preserving the owner's staged implementation notes. Initial independent Node 22.24.0 run: 8/8 API/unit passed, 2/3 browser passed; the trusted-device test failed at /en/settings/sync because the upstream enrollment form is absent.

- [x] Reviewed draft approval: enforce the exact draft version on publish/schedule, including finalized attachment changes. A stale review returns 409; no version returns 400; an updated approved version commits once and identical operation replay returns the original result. The class label is visible in review. Class events include the matching student and exclude wrong-class students.
- [x] Scoped listing: a foreign-campus cursor now returns 404 rather than allowing the query; 27 matching notices page as 25 + 2 distinct IDs.
- [x] Online browser state: nested Notice is selected in English/Urdu at 320px; active feed reconciles newly published and withdrawn items on focus/reconnect and bounded foreground polling, and hides private notices while offline or authorization cannot be confirmed. This is not an enrolled offline projection.
- [x] Attachments: an exact 12,582,912-byte PDF uploaded through the actual workspace in six measured chunks and downloaded with identical SHA-256, persisted after reload and published only after current review. JPEG/PNG/WebP (5 MiB synthetic each), GIF and PDF round-tripped via the actual API, all five rejected +1 over 12 MiB; replacement remains atomic, prior files inaccessible and worker removes obsolete objects. Published school-wide attachment accessible only in its own school, inaccessible to another campus before publication and after withdrawal; HEAD/Range and redaction checks passed.
- [x] V01 online test evidence: added regression tests that reproduced version-contract/foreign cursor failures and nested navigation/active feed failures before fixes. Final isolated announcements suite passed all 11 Vitest/API tests and 5 of 6 Chromium tests. The remaining original browser test fails at trusted-device enrollment, not on the fixed online paths. No test skipped or disabled.
- [ ] F01 remaining acceptance: section-audience catalog/verified section membership, final notice attachment archival/retention policy and approved scheduled worker deployment. Leave-review and authorized contact linkages depend on their owning records/services.
- [ ] F02 remaining acceptance: trusted encrypted offline projection/outbox and withdrawal/expiry reconciliation; safe DOC/DOCX validation and local authorized PDF/image preview. Keep unsupported file types and offline private data fail-closed until dependencies land.
- [ ] V01 final: rerun the full unmodified offline browser acceptance after trusted-device enrollment and projection exist.
- [ ] V02 final: close Phase 4 release gate on approved isolated hosted infrastructure. Actual restricted runtime DB connection, private Storage policies/hosted ingress and streams, pgTAP, scheduler/retention settings and supported-device testing remain unverified. Keep ANNOUNCEMENTS_ENABLED false outside isolated tests. No new module, production access, deployment, commit or push.

Final broader regression on the same local checkout (Node 22.24.0): Admissions 28/28 Vitest/API and 12/12 Chromium; baseline 14/14 unit and 4/4 app-shell Chromium; both production builds, ESLint and tsc --noEmit passed. Total 74 automated tests passed and exactly one Announcement offline test failed. The overall command exits 1 for that failure. git diff --check passed (Windows line-ending notices only). No changes to the owner's staged files or remote refs.

The online slice has verified evidence; parent F01, F02, V01 and V02 remain unchecked rather than masking incomplete upstream and release requirements.
