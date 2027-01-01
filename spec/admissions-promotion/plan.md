# Admissions, promotion and transfer certificates implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [Student roster, enrollment, guardians and families](../student-records/spec.md). Use the [private file service](../private-files/spec.md) for admissions attachments. Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **API and pgTAP**. Race repeated admission conversion requests. Verify one new stable student and enrollment. Reject conversion from rejected status or stale duplicate match.
2. **Browser and integration**. Preview mixed cohort rollover with repeat/hold/graduation/unmapped cases. Only approved rows move, past enrollments remain and certificates match the effective transfer.

### Test fixtures

Use the school, campus, actor and record definitions in [`fixtures.ts`](../../tests/acceptance/admissions-promotion/fixtures.ts). Validate the fixture relationships before a database or sign-in is available:

```powershell
npx.cmd vitest run --config tests/acceptance/admissions-promotion/vitest.config.ts fixtures.test.ts
```

Provision these records through the isolated development seed once the tenant, auth and roster contracts exist. The fixture definitions contain no authentication state.

- School A, campus A1 has an admissions approver and a registrar who can prepare rollover and read certificates. A School A actor assigned to A2 and a School B actor each have approval permission in their own scope. Save valid Playwright browser storage state as `approver.json`, `registrar.json`, `other-campus.json` and `other-school.json` in a private local directory. Point `ADMISSIONS_TEST_STATE_DIR` to that directory. Use the normal login and scope switch at `http://127.0.0.1:3100`.
- Seed the accepted and rejected applications with unused admission numbers. Seed the duplicate application as accepted with a previously clear identity check, then seed `existingDuplicate` with its proposed admission number before conversion. School A, campus A1 owns all three applications and the conflicting student.
- Seed the six cohort members in their source-year classes without target-year enrollments. The target contains both the next grade and the same grade in the new year. Seed the separate certificate student with an effective transfer from Grade 5 to Grade 6 on 15 February 2026, recorded on 18 February 2026.
- Restore the synthetic state before repeating a mutating suite or running the browser checks after the API suite. The successful probes write a conversion and approve a rollover. pgTAP rolls back its own transaction.

### Acceptance contract for the first implementation

The tests use the PRD route groups. The payload and UI labels below are proposed test anchors for the matching implementation slices.

- The admissions route also accepts idempotent `create` and `transition` commands. Intake starts as an enquiry owned by its creator. The application proceeds through submission, optional document review, and approval or rejection. Acceptance and rejection require approval permission. Each committed change appends to campus-scoped history. Conversion is the only route to the admitted status.
- School staff with the explicit intake settings capability can define required text fields for the school. Staff can collect values at enquiry stage, and the server checks the current requirements on submission and acceptance. Approvers can reassign owners within the application campus. Same-name records visible in the actor's scope are shown as possible matches for manual review.
- Confirmed admissions expose a printable letter on the protected application detail. An approver can record an effective-dated withdrawal for an active student with one open enrollment. The same transaction closes that enrollment and records the certificate details. Print the certificate from the protected student record.

- `POST /api/v1/admissions` accepts `action: "convert"`, `applicationId` and `admissionNo` with an `Idempotency-Key`. A successful outcome returns the canonical `studentId` and `enrollmentId`. A rejected application or stale duplicate yields a conflict and leaves the roster unchanged. Verify the result independently through the student and enrollment reads.
- `POST /api/v1/promotions` accepts `action: "preview"`, the source and target year IDs, mappings and exceptions. It returns `previewId` and per-enrollment dispositions. Approval sends `action: "approve"`, `previewId` and explicit `enrollmentIds` with an idempotency key. A selection containing an unmapped conflict fails before applying any selected row. Verify through enrollment history and the graduated student's profile. Approval can be synchronous or complete through a job in the isolated environment.
- The browser tests enter rollover from Admissions, inspect a named preview by row, and open the transfer certificate preview from the student record. Use the visible labels in the test as accessibility anchors when implementing the views. The certificate shows the effective date in both screen and print media.

### Run the acceptance tests

On the supported Node.js 22 runtime, install Chromium with `npx playwright install chromium`, then run `npm run test:admissions`. The command creates a disposable loopback PostgreSQL cluster, applies the migration, generates synthetic sessions through the app's session store, builds Next.js and runs Vitest and Playwright against the real routes. It reseeds before the browser suite. Use `npm run test:admissions -- api` or `npm run test:admissions -- browser` to run just one suite. Keep port 3100 free. The isolated runner supplies its own database connection and does not use the project's Supabase credentials.

On Windows, PostgreSQL's native test binaries require the Microsoft Visual C++ x64 runtime. If initializing PostgreSQL exits with code 3221225781, make the installed Microsoft x64 runtime available on the test process's PATH and rerun the command.

For a manually prepared isolated app and session directory, build with `npm run build` and run:

```shell
# Start the production build for the Vitest API suite in a second terminal.
npm run start -- --hostname 127.0.0.1 --port 3100
npx vitest run --config tests/acceptance/admissions-promotion/vitest.config.ts
```

Stop that server before starting the browser suite, which starts its own server on the same port:

```shell
npx playwright test --config tests/acceptance/admissions-promotion/playwright.config.ts
```

Use `-t "denies anonymous"` for Vitest and `-g "redirects anonymous"` for Playwright to run the route checks before the session fixtures exist. Run [`admissions_promotion.test.sql`](../../supabase/tests/admissions_promotion.test.sql) via `supabase test db` against the initialized local stack once Supabase and the migrations land. The SQL asserts the unique consumption and same-school foreign keys. The API race asserts the resulting records and idempotent outcome. Use `.cmd` equivalents on Windows PowerShell if script execution is restricted.

## 2. Implement the feature

1. Add admissions state transitions and immutable history, operation receipts and promotion job records.
2. Build intake search, accepted conversion, promotion preview and approval, then scoped certificate/letter templates.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.


### Admissions attachment slice (1 January 2027)

Use the central server-only Supabase Storage boundary and the existing authorized application scope. POST /api/v1/files/upload-sessions creates a durable idempotent staging record. POST /api/v1/files/:id/chunks?index=N accepts bounded binary data with X-Content-SHA256. POST /api/v1/files/:id/complete validates full size/checksum/signature, writes an immutable private object and commits the authorized reference and audit in PostgreSQL. GET /api/v1/files/upload-sessions?applicationId=... lists finalized records; authorized GET/HEAD/Range /api/v1/files/:id downloads with private no-store, X-Document-Bytes (verified size for dynamic HEAD), and safe attachment disposition. Staging is one hour, bounded at 100 active/finalized documents per application; expired staging is cleaned through the secret-authenticated internal job with durable claims/leases. PDF/image previews and other module policies remain the wider private-files feature; no new result/notice routes. Deployment must separately verify real Storage policies, ingress and scheduled cleanup.

The isolated runner overrides all Storage/Auth/DB/job credentials with loopback values. Reproduce missing-route failure before code, then verify the four exact-size fixtures from demo-documents.ts through the protected UI and download SHA-256, denied scope, retries, rollback/orphan cleanup, and full existing Admissions regression. Actual provider, deployed HTTPS and physical-paper tests remain separate release evidence.

### Review regression contract (31 December 2026)

- `GET /api/v1/admissions` keeps its array response and accepts an optional scoped UUID `after` cursor. Results are ordered by name then ID, at most 100 per page; the UI preserves search/status filters and exposes the next cursor/first page.
- `GET /api/v1/promotions?sourceYearId=<uuid>` exposes only that authorized campus/year's active cohort; the preview is bounded to 2,000 rows and 500 class mappings. Review/exception and selection controls display 50 rows at a time while preserving explicit choices. Preview returns `approvableOn` and `canApplyNow`. The approval transaction checks the school's local date again and rejects premature or stale approvals before any enrollment/status change.
- The Home entry is shown only for an enabled admissions tenant and authorized role. Nested admissions/student routes keep Home active; locale and inclusive accessibility remain intact. Use existing shared scope/auth and design tokens; do not implement the app-shell theme feature or separate file/transfer features here.
- Tests: use the isolated `review-seed.mjs` scenarios for 2,000 students, 101 matching applications, early and post-boundary approval/withdrawal, stale replay and distinct conversion operation IDs. Browser checks exercise English and Urdu RTL, 320/360/390/1280 widths, paging and explicit approval disablement. Existing scoped withdrawal rollback and certificates remain covered.
