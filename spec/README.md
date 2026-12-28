# School Management feature specifications

The [Management and School Admin PRD](../School%20Management%20System%20-%20Management%20Admin%20PRD.md) governs scope, business rules and priorities. Use the [design system](../design/design-system/MASTER.md) and [screen index](../design/screen-index.json) for visual references. The scope covers the management app and shared platform services.

Each feature folder contains three files:

- `spec.md` describes behavior, permissions and measurable acceptance.
- `plan.md` describes dependencies, test layers and implementation sequence.
- `tasks.md` places test and fixture tasks before migrations, services and UI.

Write and run the acceptance tests for the phase you are working on first. Confirm targeted tests fail on the missing behavior, then implement the narrow vertical slice and rerun them. Use synthetic fixtures, including school A with two campuses and school B with a separate actor. Add scoped denial cases before opening a private route. Record any staging/device gate that cannot run locally with the evidence required to close it. See PRD §12 for phase gates and §13 for release checks.

The baseline covers the localized six-tab scaffold, minimum security headers, process health, manifest/icons and starter checks. Entries below describe remaining product work and include optional integrations so their prerequisites are visible.

| Feature | Priority | PRD requirements |
|---|---|---|
| [Next.js app shell and accessibility](app-shell/spec.md) | P0 | §4, §7, §10, §13 and Annex A.1 |
| [School onboarding, tenancy and access control](tenancy-auth/spec.md) | P0/P1 | FR-TEN-001, FR-TEN-002, FR-TEN-003, FR-TEN-004, FR-TEN-005 |
| [Operations, audit, durable jobs and recovery](operations/spec.md) | P0/P1 | FR-OPS-001 |
| [Classes, calendar, subjects and staff assignments](classes-calendar-staff/spec.md) | P0 | FR-CLS-001, FR-CLS-002, FR-CLS-003 |
| [Student roster, enrollment, guardians and families](student-records/spec.md) | P0 | FR-STU-001, FR-STU-002, FR-STU-003, FR-STU-004 |
| [Private storage, uploads and safe streaming](private-files/spec.md) | P0 | FR-EXM-004, FR-COM-001 |
| [Fee plans, invoices and family challans](fee-plans-invoices/spec.md) | P0 | FR-FEE-001, FR-FEE-002, FR-FEE-003 |
| [Roster import and legacy migration](imports-legacy-migration/spec.md) | P0 | FR-IMP-001, FR-IMP-002 |
| [Fee collection, receipts, reversals and cash closing](payments-receipts-closing/spec.md) | P0 | FR-FEE-004, FR-FEE-005, FR-FEE-006, FR-FEE-007, FR-FEE-011 |
| [Trusted offline projection, outbox and sync](offline-sync/spec.md) | P0 | §7.1–7.2, §8 and §13 |
| [Attendance registers, leave and corrections](attendance-leave/spec.md) | P0/P1 | FR-ATT-001, FR-ATT-002, FR-ATT-003, FR-ATT-004 |
| [PWA shell, service worker and distribution](pwa-release/spec.md) | P0 shell / gated distribution | §4, §7–9, §13 and Annex A.1–A.3 |
| [Timetables and test schedules](timetables-tests/spec.md) | P0/P1 | FR-CLS-005, FR-CLS-004 |
| [Assessments, marks, grading and results](exams-marks-results/spec.md) | P0/P1 | FR-EXM-001, FR-EXM-004, FR-EXM-002, FR-EXM-003 |
| [Announcements and notice board](announcements/spec.md) | P0/P1 | FR-COM-001, FR-COM-004 |
| [Dashboards, reports and durable exports](reports-exports/spec.md) | P0/P1 | FR-RPT-001, FR-RPT-002, FR-RPT-003, FR-FEE-011 |
| [Admissions, promotion and transfer certificates](admissions-promotion/spec.md) | P1 | FR-STU-005, FR-STU-006 |
| [ID cards, QR gate and optional staff hardware](cards-gate-check-in/spec.md) | P1/P2 gated | FR-STU-007, FR-ATT-005, FR-ATT-006 |
| [Consent-aware messaging and fee reminders](notifications/spec.md) | P1/P2 gated providers | FR-FEE-008, FR-COM-002, FR-COM-003 |
| [Diary, homework, question bank and content](diary-learning/spec.md) | P1/P2 | FR-EXM-005, FR-EXM-006, FR-EXM-007 |
| [Expenses, accounts and cashbook](expense-cashbook/spec.md) | P1 | FR-FEE-010 |
| [HR, salary plans and payroll](hr-payroll/spec.md) | P1 | FR-HR-001, FR-HR-002, FR-HR-003 |
| [Stock movements and bookshop](inventory-bookshop/spec.md) | P1/P2 | FR-INV-001, FR-INV-002, FR-INV-003 |
| [Payment links and gateway reconciliation](payment-gateways/spec.md) | P1/P2 gated | FR-FEE-009 |
| [Optional management assistance](management-ai/spec.md) | P2 gated | FR-AI-001, FR-AI-002, FR-AI-003 |

## Release order

1. Finish foundation authorization, schema and synthetic test fixtures before private data. Implement shared catalog and roster, private files, invoicing/imports, then payment posting and closing.
2. Deliver trusted offline sync, student attendance and provisional cash collection with replay and conflict checks. Verify public PWA cache and device behavior.
3. Deliver the P0 test schedule, result files, notices, assessments and pilot reports. Run the complete fee fixture, offline register, upload boundary and recovery gates before an authorized pilot.
4. Extend each module through its P1 tasks, then review entitlement, approval, privacy and sandbox gates for P2. Consult the feature plan when a folder spans several priorities.
