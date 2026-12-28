# School Management System — Management & School Admin PRD
  
**Audience:** Product owner, developer, Codex/Antigravity, QA, school administrators.

> This document is the consolidated implementation specification for the management application. It preserves the baseline's six-tab app shell, Next.js/PWA stack, security and offline requirements, and extends the product into a school administration system. Where finance, data model, permissions or scope conflict with v2.0, this PRD takes precedence. No parent or teacher application is to be built from this PRD. Existing student-portal code, if present, must not be broken or deleted; its expansion is a separate future PRD.

## 1. Product vision, scope and success

### 1.1 Vision
Give a school owner or administrator one reliable operating system for admissions, students, fees, attendance, academics, staff, operations, and reporting. It should replace scattered registers and spreadsheets without requiring schools to abandon their existing workflows on day one. Particularly valuable in Pakistan: PKR challans, family and sibling billing, configurable academic calendars/grading, English/Urdu-ready interface, low-bandwidth operation and offline-first fee/attendance workflows.

### 1.2 Target users and jobs
- Owner / principal: monitor cash collection, dues, attendance, admissions, class performance, staffing, expenses and campus-level trends; approve sensitive actions.
- School administrator / registrar: set up school/campus/year/classes; admit, edit, transfer, promote or withdraw students; maintain guardians, documents, ID cards and records.
- Accounts officer / cashier: create fee schedules and invoices, issue challans and receipts, collect cash/bank payments, reconcile balances, report arrears; approved reversals and expenses.
- Academic coordinator: allocate staff/classes/subjects, manage timetable, assessments, homework/diary and marks; approve/publish results.
- Attendance operator: mark/update attendance for authorized campuses/classes, handle absence/leave and gate check-ins.
- HR officer: maintain employee records, leave, attendance and payroll.
- Inventory officer: handle bookshop and stock with controlled purchases, issues and sales.

All these are roles within the **same Management app**. A teacher's profile or guardian's contact record is administrative data, not an invitation to build their own application. Admin permissions may be assigned to staff members only when explicitly authorized.

### 1.3 Release priorities
- **P0 Pilot:** mandatory to use with approved live data; security, reliable finance and offline-critical workflow.
- **P1 Competitive release:** broader school admin feature parity, after pilot stabilization.
- **P2 Advanced / optional:** modules and integrations that require commercial validation, external approval, hardware or additional privacy controls. Document now; do not block pilot.
- **Future interfaces:** parent, student and teacher apps; common authenticated API and compatible schema only. No app-specific navigation, UI, sign-in flow, store package or portal implementation in scope here.
- **Excluded unless separately approved:** transport tracking/maps, full library circulation, OCR, document editing, biometric/facial identity recognition of children, autonomous financial/academic decisions, unrestricted AI database queries, marketing site and unrestricted third-party messaging. Inventory includes bookshop stock, not a full library system.

Success targets (initial proposed acceptance, validate with pilot): one school can import its roster, generate a complete monthly invoice run, close cash collections with no unexplained discrepancy, take attendance offline and synchronize once, produce a correct class register and receipt, and export its own records. Zero cross-school/role disclosure and zero duplicate posted payments on retry. Measure onboarding time, time per fee collection/attendance register, reconciliation errors, daily admin adoption, support time and willingness to pay. No claims of achieved performance before testing.

## 2. Competitor gap analysis and coverage

Source review of the public MySkool and SkoolApp feature pages on 28 December 2026. “Not confirmed” means not established in the reviewed public materials; it is not a claim the product lacks the feature. This is a specification comparison, not an audit of working code or trial accounts.

| Management capability | Uploaded v2 plan | MySkool | SkoolApp | PRD action / priority |
|---|---|---|---|---|
| School onboarding, roles, institution settings | Basic admin/student | Multi-role | Office dashboard | Extend RBAC, user provisioning, settings P0 |
| Multi-campus and owner roll-up | School only | Advertised on selected plans | Enterprise options; detail not confirmed | Campus-aware model P0; multi-campus analytics P1 |
| Full student admission and records | Basic student CRUD | Admissions/student records | Student records | Application workflow, status, transfers and promotion P0/P1 |
| Parent/guardian & sibling records, family account | Absent | Family links | Parent-side access | Admin family/guardian records and consolidated billing P0 |
| Class, section, subject, academic year | Simple class | Yes | Yes | Year, sections, subjects, enrollment history, teacher allocation P0 |
| Fee heads, fee plans, invoice/challan batch | Single monthly fee | Individual/family challans | Flexible fee categories/challans | Full invoice model P0 |
| Installment/partial/advance, adjustments, reversals | One payment per month; deletion | Payment tracking advertised | Collection and fee status | Add exact ledger/allocations, arrears and reconciliation P0; method detail not confirmed for each competitor |
| Digital payment gateway | Excluded | Not confirmed in reviewed pages | JazzCash/Easypaisa | Optional provider integrations P1/P2 |
| Manual daily attendance and reports | Absent | Yes | Yes | Add student and staff registers, leave & corrections P0/P1 |
| Dedicated offline attendance | Absent (general offline sync only) | Not confirmed | Explicitly no dedicated mode | Add offline admin attendance P0; tested differentiator |
| Barcode/QR, staff biometric, face camera | Absent | Advertised | Biometrics not offered | QR/barcode P1; optional hardware only P2 after approval |
| Teacher/staff records and salary | Excluded | Advertised | Not confirmed | Staff management P0; HR/payroll/expenses P1 |
| Exam datesheets, marks/grades, printable report cards | Schedule + class file uploads | Yes | Yes | Structured exams and reports, approval P0/P1 |
| Class and teacher timetable | Simple class slots | Yes | AI-assisted | Conflict-aware calendar, slots and staff allocation P1 |
| Daily tests/homework/diary | Test schedule only | Academic content, exact diary depth not confirmed | Teacher diary/tests | School admin creates/monitors content; no teacher UI P1 |
| Question bank/paper builder | Absent | Advertised | Paper drafts | Admin-managed bank and print generator P1/P2 |
| Announcements, SMS/email/WhatsApp, alerts | Internal notices only | Email/SMS & integration | Parent notifications | Consent-aware admin communication and outbox P1 |
| Student/staff ID cards | Absent | Advertised | Not confirmed | Printable batch ID cards P1 |
| Bookshop & inventory | Excluded | Advertised | Not confirmed | Stock & bookshop administration P1/P2 |
| Expenses/cashbook/financial dashboard | Fee summary only | Expenses, staff salaries | Core fees/reports | Expense approvals, cash/bank books, finance reports P1 |
| Content library/school videos | Absent | Advertised | Not confirmed | Admin manages learning resources P2; no learner UI |
| Reports/exports | Basic fees/class analytics | 25+ reports marketed | School reports | Report catalogue and filters P0/P1 |
| AI school assistant | Absent | Gate camera AI; general assistant not confirmed | AI chatbot and scheduling | Role-scoped read-only assistant P2 |
| Data import, exports, audit, reliable offline | Basic import/export and sync | Export advertised | Cloud workflow | Retain and improve admin import/recovery/permission controls P0 |

**What was added:** full school management and tenancy; admissions and guardians; structured finance; attendance; staff and scheduling; structured exam/marks/results and diary; communications; ID cards; expense/payroll/inventory; school-wide reports; optional payments, AI and hardware. Features not documented by either competitor are our proposed product differentiators, not proof of exclusivity: offline cash reconciliation, duplicate-safe sync, immutable finance history/approval trail, data import reconciliation and role-scoped offline work. Keep these acceptance-tested.

Sources: [MySkool features](https://myskool.pk/features.html), [MySkool pricing/modules](https://myskool.pk/pricing.html), [SkoolApp overview](https://skoolapp.pk/), [attendance](https://skoolapp.pk/attendance/), [fees](https://skoolapp.pk/fee-management/), [exams](https://skoolapp.pk/exams-result-cards/), [timetable](https://skoolapp.pk/timetable/), [teacher workflow](https://skoolapp.pk/teachers-app/), [parent workflow](https://skoolapp.pk/parent-app/).

## 3. Explicit overrides to the uploaded plan

| Earlier requirement | Authoritative rule in this PRD |
|---|---|
| Unique payment per student/month/year, any payment = paid | Unique invoice per school, student, period and billing scope; multiple payments and allocations are allowed. Outstanding = net billed less net posted allocations. Partial is not paid. |
| Remove paid month or delete student and all payments | Posted financial records immutable. Use authorized, append-only reversal/adjustment/refund; retire or archive student; retain historical invoices, receipts and audit. Nonfinancial draft deletion only when safe and authorized. |
| CSV requires plaintext Password column | No password column in import template; reject/redact credentials. Invite or reset through managed Auth over verified online procedure if an account is needed. Offline records pending activation. |
| Name/class dedup as identity key | School admission/registration ID is canonical. Name/class/email similarity is a warning, not proof; staff confirms any match. Preserve stable IDs. |
| All operations use service role | Keep same-origin server-only Supabase boundary. Production interactive data operations use a restricted RLS-enforced DB role, not a bypass role. Use service role for narrow Auth/admin/storage jobs with central authorization; if legacy service-role queries are retained temporarily, explicitly enforce and test school/object/action checks and migrate before live data. |
| Student portal part of v2 | Management app only for new development; retain compatibility of any existing portal and access controls, but do not add parent/teacher/student UX. Admin manages data/publish state for future consumers. |
| Old 6 tabs | Retain: Home, History, Class, Result, Announcement, Summary. Add nested module hubs, not a crowded new bottom bar or mandatory sidebar. |
| Old feature exclusions | Approve extension to management attendance, guardians, exams, staff, expenses, payroll, inventory, notifications and optional integrations as specified here. Transport/maps, learner/teacher app development, OCR and document editing remain excluded. |

## 4. Application information architecture and UX

One responsive Next.js app. Use locale-relative routes with default English and Urdu-ready RTL. School name/active campus and role in header; active year/campus switch where relevant. Bottom-navigation six equal-width items with icon + abbreviated accessible label at 320/360px and full labels at desktop. No replacing baseline with sidebar. Keep management app independently installable; no separate role-app build in this release.

| Tab (existing route) | Primary workspace | Nested pages and secondary modules |
|---|---|---|
| Home / | Search roster and quick collection | Student detail, admissions pipeline, guardians/families, bulk imports, intake, cards, student attendance |
| History /history | Transactions | Fee plans/heads, invoices/challans, collect, payment history, refunds/reversals, daily closing, accounts, gateway reconciliation |
| Class /classes | Academic structure | Years, classes/sections, subjects, faculty, assignments, timetable, attendance, diary, test schedule |
| Result /results | Exams & results | Assessment setup, mark entry/import, grading, datesheets, report cards, publication, question bank, file attachments |
| Announcement /announcements | Communications | Notices, audiences, templates, messages, delivery logs, leave requests, consent, content resources |
| Summary /summary | Principal dashboard and module directory | Class analytics, campus dashboard, HR/payroll, expenses, inventory/bookshop, ID cards, reports/exports, settings, permissions, sync, audit and backups |

High-traffic links (Collect fee, Add student, Mark attendance, New notice) available on authorized home/dashboard. Module navigation via headings, cards, in-page tabs, search and contextual back navigation. School/campus switch invalidates filters, sessions and offline scope. Admin sees only modules/permissions assigned; inaccessible links hidden for convenience but API always enforces access.

Screen states: loading, empty, validation error, forbidden, unavailable, stale offline data, queued/pending, conflict, partially completed import/export job, retry, completed. Display exact balance and status with text, not color alone. Mobile bottom sheets or full-screen forms; accessible desktop tables, keyboard navigation, print layouts. 44–48px touch targets; safe-area padding; focus management; dark/light theme, contrast target WCAG 2.2 AA. No private data in public print preview or shared URL.

## 5. Functional requirements (FR) and acceptance criteria

Each module below includes stable IDs, priority, behavior and concrete outcome. Only authorized school-management users may operate these workflows.

### 5.1 School onboarding, tenancy, configuration and users (P0/P1)
- **FR-TEN-001 (P0):** protected initial owner provisioning (no public arbitrary admin grants); school display/legal name, unique slug, logo, school contact, currency (PKR default), timezone (Asia/Karachi default), locale, academic year and branding/receipt settings. Verify own backend health. Every admin chooses active authorized school.
- **FR-TEN-002 (P0):** campus/branch model with code, name, contact, active status and default branch; single school automatically has one initial campus. Data scoping includes school_id and campus_id where applicable. Campus create/archive; no deletion with active enrollments/memberships or posted finance. Multiple branches must not create duplicate identity or shared unauthorized data.
- **FR-TEN-003 (P0):** invite/provision users with stable identity, assign roles at school/branch/module scope, status pending/active/suspended/revoked, role-change audit, session revoke. No credentials in files, exports or logs. Owner establishes initial roles through explicit authorized workflow.
- **FR-TEN-004 (P0):** granular permissions for view/create/update/approve/publish/reverse/export/sync; default deny. Principal/cashier/registrar/academic coordinator/HR/inventory only authorized operations. Role and object authorization rechecked server-side. Changes take effect online immediately; expired offline authorization cannot be assumed current.
- **FR-TEN-005 (P1):** campus overview, switch and aggregated principal reports if cross-campus scope granted; tenant feature entitlements and subscription status, plan configuration from controlled platform admin/back-office process, never from tenant self-edit. No one school's usage/report appears to another.
- **Acceptance:** create two fake schools and two campuses; invite cashier restricted to campus A; cannot edit roles, see campus B or tenant B, export private records, or self-escalate. Revocation terminates server access.

### 5.2 Student information, admissions, guardians and enrollment (P0/P1)
- **FR-STU-001 (P0):** roster search by stable admission/GR number, name, class, section, campus, year, status and fee status; local search on authorized decrypted cache; debounced/paginated remote search, sorting and empty state. Create/edit student: stable UUID, admission number unique per school, name, enrollment date, class/section, campus, academic year, contact where appropriate, fee plan, active status, optional photo/required school fields. Require enrollment before billing. DOB/address/ID data optional only if school needs them; protect sensitive fields by permission.
- **FR-STU-002 (P0):** detail view profile, guardian links, current and historical enrollment, fee grid for all twelve months with year selection, installment and status, receipts, attendance summary, published academic history, documents and audit timeline. No password read/display. Changes preserve historical identity and records.
- **FR-STU-003 (P0):** guardian/family directory with verified contact, relationship and authorized linkage; one guardian may link multiple children, multiple guardians per student; household grouping and preferred contact. Family consolidated challan links individual obligations without duplicating them. Do not infer linkage by names; verified admin action required. Guardian records are admin-side only.
- **FR-STU-004 (P0):** class/section/campus reassignment and status active/on leave/withdrawn/graduated/archived; record effective date/reason, keep historical enrollment and fee class snapshot. Archive/disable access rather than cascade-delete posted finance. Protect orphan classes; allow only authorized draft cleanup.
- **FR-STU-005 (P1):** admissions pipeline: enquiry, application, documents requested/received, review, accepted/rejected/withdrawn, admission. Capture source and school-defined required fields; search/filter, duplicate warning, assign intake owner, status history, admission letter/confirmation and convert accepted application to one student/enrollment (idempotent). Public admissions form is a future separately approved interface.
- **FR-STU-006 (P1):** bulk promotion/rollover preview old/new year, mapping classes, hold/repeat/graduation exception, conflict list, explicit approval, no overwriting old enrollment. Student transfer/withdrawal certificate, admin print/export templates.
- **FR-STU-007 (P1):** ID/registration cards, individually or batch, configurable school logo/color, student's limited public fields and opaque QR/barcode token; no embedded fee balance, address, phone or sensitive data. Revoke/reissue card IDs.
- **Acceptance:** same admission ID import twice yields no duplicate; two siblings one family can have separate billing; transfer preserves historic class, payment and attendance; archive does not delete receipt or permit class misassignment.

### 5.3 Classes, academic calendar, subjects and staffing (P0/P1)
- **FR-CLS-001 (P0):** manage academic years, terms, holidays/working days, grade/class, section and subject catalog. School type supports school and coaching batches (configurable labels). Normalize name within relevant year/campus/level and enforce unique combination. Default academic calendar and timezone editable.
- **FR-CLS-002 (P0):** live student count by active enrollment, list/history, assign students; protect archive/delete when active enrollment or dependent data exists; reject at DB level even with concurrent assignment. Historical records remain reportable.
- **FR-CLS-003 (P0):** staff/faculty directory, teacher identifier, school/campus/subject/class assignments, primary teacher and availability, status and effective dates; no separate teacher account/interface required. Personnel documents must be permission-scoped. Staff invitation only if authorized for a management role.
- **FR-CLS-004 (P1):** timetable builder: class/section, teacher, subject, room/resource, weekday, start/end HH:MM, period and term, multiple schedules; validate start < end and detect overlapping assignments for class, teacher or room. Filter by class/teacher/room; draft/publish; print/export; substitution and reason. Later schedule suggestions may optimize constraints, always review/approve.
- **FR-CLS-005 (P0):** test schedules by class/subject/date; optional start/end paired, ordered and conflict warnings; chronological list and edit/withdraw. Support daily/weekly tests with calendar, not just one end-of-term exam.
- **Acceptance:** attempting to overlap one teacher/room is blocked or presented for explicit authorized resolution; prior class assignment remains in history; invalid times and duplicate class rejected.

### 5.4 Fee management, invoicing, collections and accounting integrity (P0/P1)
**Canonical money model.** Store decimal amounts as NUMERIC(12,2) (or explicit integral minor units in APIs) and currency. Never use binary float to compute balances. Use immutable server-generated transaction IDs, original recorded and posted timestamps, actor, campus, period snapshot and audit. Display monthly grid statuses derived from invoices/allocations, never a toggle that deletes money. Billing month 0–11 legacy mapping at import only; canonical invoice period is school-local start date/year/period with validation.

- **FR-FEE-001 (P0):** configure fee heads: tuition, admission, exam, lab, optional transport charge (no tracking), other approved fee; recurring or one-time, amount, effective dates, mandatory/optional, campus/grade scope. Version fee plans and student-specific overrides, scholarships, sibling discount, waivers, late fee rule and approval. Preserve the fee amount/class snapshot for invoices already issued; do not rewrite history.
- **FR-FEE-002 (P0):** generate invoice/challan monthly or ad hoc, preview/batch selection by school/campus/class/section/student, billing cycle, due date, lines, fees/discounts/totals, normalized status. Unique school + student + billing period + designated scope. Retries and concurrent batch jobs produce no duplicate invoice. Recurring due day 29–31 caps at month end; explicit due date override applies to specified period. Issue PDF individual and family challan; family document aggregates underlying student invoices, never bills twice. Print A4/two-copy template and configurable receipt header.
- **FR-FEE-003 (P0):** invoice states draft/issued/void (authorized), with derived unpaid-before-due, overdue, partially paid, paid, credit where authorized. Net due = issued charges + posted adjustments − discounts/waivers − net allocations. If overpayment, put excess in explicit customer credit/unallocated balance; no negative due display pretending cash is owed. Show arrears by age based on actual due date, current month, year, student/class/campus. Never label future-due amount overdue.
- **FR-FEE-004 (P0):** cashier records full/partial/multiple/advance payments, approved methods cash/bank/manual reference; allocate to one or several invoices including siblings, show net remaining and unapplied credit. Client supplies operation ID; server verifies permission, amount, invoice membership, exact allocation totals, locks relevant invoice rows or enforces safe transaction concurrency; no duplicate receipt on lost response/retry. Issue unique school-scoped receipt number after posting; optional provisional offline receipt clearly pending until sync. No deletion/overwriting of posted amounts.
- **FR-FEE-005 (P0):** receipt PDF printable/downloadable with school, student or household reference, amount/currency/payment method/date, applied invoices, remaining due, operator, number/status. History newest first with filters month/year/class/campus/student/method/status, receipt references, payment/reversal/credit, totals and safe Unknown fallback for legacy missing refs. Search/report by canonical posted state, reconcile with totals.
- **FR-FEE-006 (P0):** reversed/refunded/adjusted posting: authorized actor chooses original transaction, reason, amount and approval per school policy; append reversal linked to original and reverse corresponding allocations transactionally, preserve audit and receipt. Reject reversal above unreversed value; issue reversal notice/receipt, show recalculated balance. Draft invoice may void only when no inconsistent posted allocations; corrected issued invoices use adjustment/reissue process. No hard-delete of ledger/invoice/posted payment/receipt.
- **FR-FEE-007 (P0):** daily cash collection and closing by cashier/method/campus/date, opening/collected/reversed/expected/actual and discrepancy, close approval, reopen only with audited authorization. Offline batch remains pending and cannot be included as final settled cash without reconnection/reconciliation. Track class snapshots for historical reports.
- **FR-FEE-008 (P1):** fee reminders/arrears workflow: overdue list with guardian contact rights, draft message, preview eligible recipients, opt-out/suppression, approved templates, consent and send status. No disclosure of child's fees to unauthorized guardian or class-wide groups.
- **FR-FEE-009 (P1/P2):** licensed/approved JazzCash and Easypaisa (or another school merchant provider) integration through server-only adapter. Management configures merchant onboarding reference, payment request, verified signed webhooks and reconciliation. Never collect/store card PINs, wallet secrets or payment credentials; no payment confirmation from client redirect, screenshot or unverified reference. Verify amount/currency/ref, dedupe provider event and transaction, handle pending/success/failed/refund/chargeback; reconcile settlement and exceptions. No parent payment UI in this PRD, optional admin-generated payment request/link requires approved provider and school. Digital payments require network; disable feature until merchant/contract/config verified. No live transactions in tests.
- **FR-FEE-010 (P1):** expense category, supplier/payee, amount and attachment, fund/cash/bank account and campus, requested/approved/posted/reversed lifecycle; separation of create vs approve where feasible; basic cashbook, income/expense and fund movement with exact totals. Not full tax/statutory accounting; export to accountant. Payroll settlements and bookshop sales link to posted finance without double counting.
- **FR-FEE-011 (P0/P1):** principal dashboard expected/billed/collected net of reversals/outstanding/unapplied credit and collection rate, paid/partial/overdue counts, school/campus/class comparison, last three months across year boundaries, selectable historical periods. Expected historical amounts from actual issued invoices or labeled current estimate; no empty class ranking or NaN; never double count siblings or multiple payments.
- **Required fixture:** generate PKR 5,000 invoice twice → one invoice. Post 2,000 → partial, due 3,000. Retry identical offline operation after lost response → same receipt, due unchanged. Post separately 3,000 → paid, due zero. Reverse second installment with reason and approval → due 3,000, both original postings and reversal retained. Change next period fee to 5,500 → earlier billed 5,000 unchanged. Archive student → history preserved. Tenant B cannot read or mutate record, receipt, report, or allocation.

### 5.5 Attendance, leave and gate administration (P0/P1/P2)
- **FR-ATT-001 (P0):** class/section/date register shows active enrollment for school-local instructional date, statuses present/absent/late/leave/not marked. Mark individually or select all present then exceptions; save draft, submit, lock/approve register per school settings. Non-working day behavior explicit. One record per enrollment and session; cannot mark duplicate or a student outside scope.
- **FR-ATT-002 (P0):** dedicated offline admin attendance: trusted device cache scoped class roster and valid dates, mark and queue atomic update, pending/confirmed indicators, on reconnection validate session/enrollment/operator and reject stale conflicts; correct via reasoned audited amendment; no duplicate sessions or silent overwrite. Class totals match accepted statuses.
- **FR-ATT-003 (P1):** leave intake from office: student/staff, dates, reason category/optional sensitive notes, request/approve/reject, authorized attachment, overlap and date validation; approved leave reflected in register without overriding already locked record unnoticed.
- **FR-ATT-004 (P1):** daily/monthly class/staff attendance reports, absent/late trends, missing/unsubmitted registers, exceptions and permission-scoped alerts. Staff clock-in/clock-out records and corrections feed payroll only after approval.
- **FR-ATT-005 (P1):** optional barcode/QR check-in station within Management app, scan opaque revocable token against school/campus, validate check-in/out mode, dedupe repeated reads and offline events, show exception for unknown/expired card. Camera permission requested only on scanner route; offer manual lookup and barcode-reader keyboard input.
- **FR-ATT-006 (P2 gated):** staff biometric device import/connector only after customer request, compatible hardware, local privacy review, permission and retention checks. Prefer event ID/time, avoid storing raw fingerprint/face templates centrally. Do not enable children's biometrics/facial gate recognition by default; separate approval and privacy assessment required, offer QR/manual alternative. No face-image training collection in pilot.
- **Acceptance:** mark 30-student class offline, close/reopen and reconnect; exactly one register, same totals, second operator's conflicting change requires resolution; no absent notification until accepted posting plus school-approved channel/consent.

### 5.6 Exams, marks, academic records and learning administration (P0/P1)
- **FR-EXM-001 (P0):** assessment categories (daily, weekly, monthly, midterm, final), class/subject/term, date, max marks, optional pass mark, weighting, grading policy/version and status draft/scheduled/marks-open/locked/published/cancelled. Date sheets and printable schedule, class/teacher filters. Validate totals/missing scores; absent/exempt distinguished from zero.
- **FR-EXM-002 (P1):** management marks-entry/import grid by class and subject with row-level validation/permission, bulk paste/template, max and min, missing/absent states; save draft; correction log; authorized lock then publish. No student-specific data exposed through a class-shared file. Prevent publication with invalid/incomplete records unless school explicitly approves a labeled partial release.
- **FR-EXM-003 (P1):** grade calculation, weighted totals, percentage, pass/fail, configurable board-specific grade bands with non-overlapping thresholds and versions; subject and student report cards with school branding, remarks, attendance snapshot, approved publication; preview/print/export PDF, individual file link only through authorized API. Rank/positions optional per school, tie policy approved; no unverified board defaults.
- **FR-EXM-004 (P0):** preserve existing class result upload/list/delete draft/withdraw publication: exam name, class, file, relative upload time, private in-app PDF/image preview, authorized download. PDF/JPEG/PNG/GIF/WebP max 5 MiB (5,242,880 bytes), exact bound; one byte over rejected. Class-wide file only if explicitly intended for all recipients; individual marks private. Use approval and withdraw state for published results, audit retention.
- **FR-EXM-005 (P1):** admin manages diary/homework posts and daily tests: class/subject/date, description, due date, optional attachment, draft/published/archived lifecycle; dashboard shows missing/unpublished diary per class and test completion. Administrative entry/oversight only; no teacher or student submissions UI.
- **FR-EXM-006 (P1/P2):** question bank: subject/topic/class/difficulty/type, prompt, answer key, marks, source/license metadata; paper builder selects questions, duplicate detection, difficulty/topic/marks constraints, teacher/admin review, printable paper and separated answer key; no automatic publication. Allow only school-authorized content; AI drafts later and must be reviewed.
- **FR-EXM-007 (P2):** admin-managed content library/video resources with title, class/subject, file or approved link, permissions, publish/unpublish, access and retention. No student playback/learning app; media hosting/storage limits reviewed separately. No copyrighted upload without authority.
- **Acceptance:** invalid 101/100 rejected, zero/absent distinct, marking draft not published, approved report card matches fixture, withdrawn report no longer published, uploaded file boundaries and tenant isolation proven.

### 5.7 Announcements, notifications and admin communication (P0/P1)
- **FR-COM-001 (P0):** announcements with title, description, audience school/campus/class/section (consistent target fields), optional attachment, valid future expiry, draft/scheduled/published/withdrawn/expired; edit, preview, search and active feed. Existing attachment formats PDF/JPEG/PNG/GIF/WebP/DOC/DOCX at 12 MiB (12,582,912 bytes), MIME/signature/size validation. Active feed excludes expired items offline and online; scheduled worker handles archival/cleanup with retention.
- **FR-COM-002 (P1):** communication templates for payment reminder, receipt, absence, new result, admission and announcement; preview audience/count/exclusions, selected recipient contact authority/opt-out, send approval, scheduled job, delivery queued/sent/failed/unknown and retry. Keep per-tenant message quotas, provider cost controls, delivery attempt log.
- **FR-COM-003 (P1/P2):** approved email/SMS/WhatsApp provider integrations using server-only credentials and templates, consent/legal requirements and rate limits; no scraping, unauthorized bulk messaging, or claims of unlimited free messages. In-app notification events and device subscription API compatible with future portals, but no separate app UI or push setup now unless scope approved.
- **FR-COM-004 (P1):** notice board and calendar, recipient-specific publication events, leave request admin review, parent/teacher contact records (not messaging apps). Archive/export logs within retention with PII minimization.
- **Acceptance:** expired post hidden, wrong-campus recipient excluded, unapproved message not sent, retry avoids duplicate, missing attachment cleanup idempotent, result publication communicates only to intended account links.

### 5.8 HR, staff payroll and expenses (P1)
- **FR-HR-001:** staff record employee ID, name, role, branch/department/subjects, joining/status, authorized contact/contract data; archived staff retained for payroll history. Attendance/leave/assignment view, limited access to private documents.
- **FR-HR-002:** salary plans/version history, base salary and approved allowances/deductions, advances and leave-related adjustments; period payroll draft, roster and attendance review, explicit approvals, freeze input snapshot, generate pay slips and payroll register. No automated employment/legal decisions, payroll compliance or statutory calculations assumed without school accountant confirmation.
- **FR-HR-003:** record disbursement reference/method/date, post expense/ledger link atomically, partially paid/reversed where approved, prevent double payment on retry. Payroll details visible only to HR/accounts/owner per permission, not general teachers or attendance operators.
- **Acceptance:** two payroll runs for same period do not duplicate; approved leave adjustment checked, payslip immutable after posting, unauthorized user denied even direct ID request.

### 5.9 Inventory, bookshop and physical operations (P1/P2)
- **FR-INV-001:** item/SKU/barcode, category, supplier, location, opening stock, cost/price, reorder threshold, optional variant, active status. Stock receipt/issue/transfer/adjustment/sale as audited movements, not direct editable historical count. Prevent negative stock by default, reconcile counted stock and reason adjustments.
- **FR-INV-002:** school bookshop: configured books/uniform/stationery sale, optional student/family reference, receipt, discount/return, payment method, inventory and financial posting in transaction; no online retail store. Expenses/purchases linked without duplicate posting.
- **FR-INV-003:** stock reports valuation method approved, quantity/location, low-stock, movement, receipt/sale and supplier. Optional scan UI on authorized route. Printable student/staff cards delivered in FR-STU-007; staff cards use limited non-sensitive data.
- **Acceptance:** repeated sale operation decreases stock once, returns create linked movements, permissions prevent cashiers from changing cost/stock without authorization, inventory report reconciles.

### 5.10 Reports, dashboards, import/export and operations (P0/P1)
- **FR-RPT-001 (P0):** owner dashboard cards for active admissions/students, collected/billed/due/partial, class/campus fee trends, attendance summary, missing registers, admissions activity, announcements and sync health. Class Analytics drill-down with totals and clear period/campus labels, historical class basis. Role-scoped views and no unauthorized aggregate (small groups suppressed where needed).
- **FR-RPT-002 (P0/P1):** report catalogue: student roster, admissions, withdrawals/promotion, class counts, guardians, monthly invoices, collection by method/cashier, overdue aging, family balances, waivers, receipts/reversals, daily cash closing, monthly year-wise totals, attendance day/month/absence, staff attendance/leave, exam scores and grade distribution, results publication, timetable, payroll, expenses, stock, audit, notification delivery, import and sync exceptions. No unsupported figure fabricated for disabled modules.
- **FR-RPT-003 (P0):** CSV/PDF current month and selectable month/year; XLSX where supported; accessible print/export with filters, exact totals and generated date, permission-scoped export audit, no credential/secret columns, CSV formula-injection prevention, safe filenames, local offline export marked stale/last-sync. Large exports asynchronous durable jobs, authorized re-download, retention limits.
- **FR-IMP-001 (P0):** roster CSV/headerless/pasted CSV/XLSX; BOM, quoted commas, blank rows, normalized fields, sample template; review legacy XLS supported parser/security or explicit conversion to CSV/XLSX, not silently accepted. Canonical: AdmissionNo,Name,Campus,AcademicYear,Class,Section,FeePlan,GuardianName,GuardianContact,MonthlyDueDay,Email(optional). No Password column. Required minimum admission number/name/active class/fee plan; optional contact according school policy.
- **FR-IMP-002 (P0):** preview counts, row errors with row number, duplicate identity candidates and explicit skip/update; stable IDs, no silent merges; bounded transactional batches with partial success and added/updated/skipped/failed counts. Stage non-sensitive draft only; revalidate all server side. Do not create guardian links or invitations automatically from unverified contact. Additional import templates for attendance/marks/staff/fee opening balances only after module validation.
- **FR-OPS-001 (P0):** sync settings, read-only backend health, device list/revocation, last sync, pending counts, per-entity pause/resume, conflict queue, latest 100 safe sync log rows, storage/quota, reconnect/retry. Tenant data export and restore runbooks; system maintenance jobs and audit access. No server key entry in browser.
- **Acceptance:** test CSV malicious formula, invalid rows, duplicate stable ID, partial commit and retry; empty class totals, year boundary, role/campus filter, export no credentials; report equals transactional fixture and no other school data.

### 5.11 Intelligent management assistance (P2, optional)
- **FR-AI-001:** staff-facing read-only assistant using allowlisted, server-authorized report tools, e.g. “Which classes have unsubmitted attendance?” or “What are this month's outstanding dues?” Return aggregate/citations to internal report IDs, period and filter. No raw SQL generated/executed unrestricted, no service role keys in prompts, no unrestricted cross-school retrieval, no unnecessary children's PII sent to external models.
- **FR-AI-002:** suggested timetable constraint resolution or question-paper draft from authorized bank, clear proposal, human review and explicit publish. Do not autonomously grade students, change invoices, contact parents, make payroll decisions or deploy changes.
- **FR-AI-003:** feature entitlement, cost/usage caps, audit, prompt-injection and privacy testing; disabled by default until provider/data-handling approval and acceptance. Manual deterministic reports remain available.

## 6. Role permissions and audit requirements

Roles are templates; exact permission sets stored and validated. Owner may assign lesser roles, never bypass tenant scoping. Separate approval for posted financial reversal, payroll, sensitive exports, results publication, and outbound mass notification. Small schools may use one person in multiple authorized roles but audit still records the actor and approved policy.

| Management role | Typical permitted areas | Explicit restrictions |
|---|---|---|
| Owner / principal | Authorized schools/campuses, dashboards, approvals, role assignment, reports | No service secrets; another school never visible |
| School admin / registrar | Admissions, student/family/class settings, enrollment, cards, imports | No finance reversal/payroll unless separately granted |
| Accounts / cashier | Fees, invoices, collection, receipts, finance reports, approved expense | No academic marks or HR private data unless authorized |
| Academic coordinator | Timetable, classes, assessment, marks, results, diary | No financial edits/salary |
| Attendance officer | Assigned campus/class registers, leave workflow | No unrelated student profile/fees/payroll |
| HR/payroll | Staff, approved attendance and payroll | No unrelated student details; approval required by policy |
| Inventory officer | Stock, bookshop actions and reports | No payroll or unrelated school data |
| Platform support (internal) | Explicit scoped support case, time-limited and logged | No broad invisible tenant access or customer secrets |

Log actor, school/campus, action, resource, time, request ID, reason, safe before/after metadata, approval and source operation; redact secrets and unnecessary PII. Finance audit immutable via DB grants; support exports and retention policy. Never log raw auth, uploaded child files or payment credentials.

## 7. Technical architecture and contract

**Mandatory stack:** Next.js 16 App Router (Turbopack), React 19, TypeScript strict, Tailwind 4, supported Node.js 22 LTS; Supabase PostgreSQL/Auth/private Storage; Zod, React Hook Form, Dexie/IndexedDB, Web Crypto, Recharts, Lucide React, Papa Parse, ExcelJS, PDF-lib, local PDF.js, responsive virtualization; Vitest, Playwright, Testing Library, pgTAP/Supabase CLI v3, GitHub CI. PWABuilder Android/iOS/Windows packaging after testing.

```mermaid
flowchart TD
 A["Management PWA: Windows / mobile / browser"] --> B["Same-origin Next.js /api/v1, Sessions, RBAC"]
 A <--> C["Encrypted device-scoped IndexedDB / outbox"]
 B --> D["Authorized domain services / transactional DB repository"]
 D --> E["Supabase PostgreSQL: tenant-scoped tables / RLS"]
 D --> F["Managed Auth / private Storage"]
 E --> G["Durable outbox and jobs"]
 G --> H["Approved messaging / payment integrations"]
 I["Future parent/teacher apps (not built)"] -. "Future authenticated API contract" .-> B
```

- Locale routing enforced in src/proxy.ts, no middleware.ts. Sole visual root layout src/app/[locale]/layout.tsx includes html/body, await params, validation; no src/app/layout.tsx. Default /en and future /ur; exclude /api, /_next, static assets, icons, manifest, worker, well-known from redirects; preserve query strings.
- All browser/packaged app reads/writes/auth/files via own HTTPS origin. No browser Supabase SDK/client, calls, credentials, auth token, Realtime or signed URL. Do not put keys into NEXT_PUBLIC_* or browser bundle. Central server-only src/lib/supabase/server.ts and typed authorized DB/repository methods; protected modules import 'server-only'. Server components call same domain services; Route Handlers validate, rate-limit, authorize and serialize safe results. API independent of locale.
- Confirm app session and school membership, campus, permission and object scope server-side on every request/store/export. Opaque high-entropy cookie with hashed session store, HttpOnly Secure SameSite, Path=/, no Domain, rotate on role/scope/login, expiry/revocation checked; CSRF/Origin validation including logout. Managed Auth login/provisioning via separate server-only client; no raw credentials stored or exported.
- Sensitive app tables in private schema or Data API disabled; revoke inappropriate PUBLIC/anon/authenticated table/RPC/sequence grants; enforce RLS and default privileges. Use restricted non-BYPASSRLS runtime role, not table owner, with transaction-local verified actor/school context set by trusted server, parameterized queries and tested policies. Use FORCE RLS where appropriate on owned tables; explicit schema-qualified functions/fixed search_path, SECURITY INVOKER preferred. No client supplies trusted IDs/role or arbitrarily sets DB context. Privileged service-role/secret bypass RLS: only narrow authorized back-office/Auth/private Storage operations, never assume RLS restricts it. If legacy service-role data queries remain during migration, central typed fail-closed scope checks and tests for every object; replace before live pilot. 
- Server-controlled background work: durable database outbox/jobs with claim/lease/retry/backoff/dead-letter/idempotency, for invoice batch, notifications, expiry, exports, file cleanup and payment reconciliation. Scheduled jobs not dependent on all app windows open; job identity least-privilege and secret-authenticated.
- No external map/font/CDN: self-host licensed WOFF2 via next/font/local. No maps in scope; if separately approved use bundled Leaflet + OSM tiles only with attribution/terms, no offline prefetch. CSP/security headers in next.config.ts, reviewed exceptions only. No static export.
- Application routes retain six existing tabs; additional nested pages in (admin), not new role apps. Existing student routes remain isolated if already implemented.

### 7.1 Canonical data model
UUIDs (stable per operation), timestamptz UTC, school-local calendar date/time for periods, immutable school_id and creation timestamps, managed version/updated_at on syncable records. Foreign keys include school_id with unique referenced pair; campus-aware constraints; never let a referenced object from a different school pass. Index school/campus + access keys/status/date; paginate; archive/retire if references or posted history must remain. Database constraints and transaction procedures enforce invariants even if UI bypassed.

| Domain | Tables and key requirements |
|---|---|
| Tenancy | schools(id, slug unique, currency, timezone, settings), campuses(school_id, code unique), academic_years, terms, school_calendar, feature_entitlements/subscriptions |
| Identity | profiles, school_memberships(school, auth_user_id, status, scope), memberships_campuses, roles, permissions, role_permissions, app_sessions(token_hash, expiry, revoked), trusted_devices, guardian_student_links |
| Student | enquiries, applications(status, owner, consumed_student_id unique when admitted), students(admission_no unique per school, status), guardians, families, family_members, student_documents, enrollments(year, class, section, campus, effective dates), promotion_jobs/transfer_events |
| Academics | classes, sections, subjects, class_subjects, staff_assignments, timetable_slots, rooms, test_schedules, assessments, assessment_subjects, mark_entries(enrollment/assessment/subject unique), grade_policies, result_publications, report_cards, results_files, question_bank, paper_templates, paper_items |
| Attendance | attendance_sessions(school/campus/class or staff/date/session unique), attendance_records(session + enrollment/staff unique), attendance_changes, leave_requests, gate_events(unique device/event IDs), cards(revocable token hash) |
| Finance | fee_heads, fee_plans, fee_plan_versions, student_fee_assignments, invoice_periods, invoices(unique school/student/period/scope), invoice_lines(amount snapshot), invoice_adjustments, payments(immutable posted amount/reference), payment_allocations(link payment + invoice, amount), credit_balances, reversals(link original, reason, approved), receipts(unique school/series/no), cash_sessions/closings, accounts, ledger_entries, expenses, expense_categories, gateway_events(provider/event unique), reconciliation_items |
| HR | staff(employee_no unique school), staff_documents, salary_plan_versions, payroll_periods, payroll_runs, payroll_items, payslips, disbursements, attendance/leave references |
| Inventory | inventory_items(unique school/SKU), locations, suppliers, stock_movements, purchases, bookshop_sales/items/returns, links to payment/expense |
| Communications | announcements(target scope), diary_posts, content_resources, notification_templates, notification_preferences/consent, publication_events, notification_outbox, delivery_attempts |
| Files, import, export | files(bucket, generated path, checksum, bytes, MIME, status), upload_sessions/chunks, import_jobs/rows, export_jobs, storage_cleanup_jobs |
| Sync/governance | sync_mutation_receipts(unique school/actor/mutation, fingerprint), school_change_counters, sync_changes(cursor, upsert/delete/retire, entity/version), audit_events, sync_preferences, opt-in retention/consent, job_queue, backups/restore records |

Money transaction rules: total allocations <= posted available payment; allocation and invoice school match; posted amount immutable; reversal cannot exceed unreversed amount; transaction updates balance projection or computes from authoritative postings, and inserts audit, mutation receipt and change journal atomically. Use decimal strings in API, row locks/version constraints, dedup key. Historical class and fee plan snapshots stored. Enforce unique invoice scope, not unique monthly payment. Protect account role and invoice mutation via grants/procedures. Use SQL migrations with pgTAP and explicit role/grant tests.

### 7.2 API surface (versioned)
Standard success {data, meta:{requestId, pagination}} and error {error:{code,message,fieldErrors},requestId}; statuses 400/401/403/404/409/413/422/429/500/503; inaccessible ID responses do not reveal existence across tenants. Sensitive API/file responses private/no-store. POST operations with idempotency key for critical mutations; PATCH with baseVersion/If-Match convention; nonfinancial delete guarded; finance reversal endpoints not DELETE.

| Method / route group under /api/v1 | Required operations |
|---|---|
| auth/login, logout, session, invitations, roles | Authenticate; invite/reset; role assignments/revoke sessions, context switch |
| schools, campuses, years, terms, settings, memberships | Scoped setup/config and admin users |
| students, students/:id, admissions, guardians, families, enrollments, promotions | CRUD where appropriate; archive/link/accept/import preview/commit |
| classes, sections, subjects, staff, assignments, rooms, timetables, test-schedules | Scoped list/detail/create/update, conflict checks, archive, publish |
| fees/heads, plans, invoices, invoices/generate, invoices/:id, payments, payments/:id/reverse, receipts, credits, closings, reconciliation | Fee rules, idempotent generation/collect/allocate/reverse/close, query and print |
| attendance/sessions, attendance/batch, attendance/:id/corrections, leave, gate-events | Registers, submit/approve, corrections, staff attendance, scan queue |
| assessments, marks/import, marks, results, results/publish, report-cards, question-bank, papers | Draft schedules, validate/lock/publish, private file/export, question builder |
| announcements, diary, notices, templates, notifications/preview, notifications/jobs | Role-scope audience, expiry, approvals, delivery, retry |
| hr/staff, payroll/runs, payroll/approve, payslips, expenses, accounts | Approval and posted finance, reports, review |
| inventory/items, stock/movements, bookshop/sales, bookshop/returns | Stock movements, audited sale and return |
| imports/preview, imports/commit, exports, reports, analytics | Bounded, validated and scoped; durable jobs; downloadable artifacts |
| files/upload-sessions, files/:id/chunks, files/:id/complete, files/:id (GET/HEAD) | Private staging, idempotent bounded chunks, checksums, authorized streaming/range |
| payments/webhooks/:provider | Provider signature, replay protection, amount/reference reconciliation; not browser role endpoint |
| sync/push, sync/pull?cursor=, sync/status, devices/revoke | Idempotent queue, scoped ordered journal/cursor, device/session check |
| ai/query (P2) | Allowlisted read-only tools and evidence; no free-form database access |
| health, internal/jobs/... | Minimal health; private worker auth; no secrets |

Future parent/teacher apps can use separately approved scoped APIs on this shared model; do not add their routes or role experience in current deliverables. Existing student portal route behavior remains unchanged where compatible with new invoice/status rules; test no unauthorized fields.

### 7.3 Private storage, uploads and file handling
All uploads go through same-origin server with authorization; private Supabase buckets for results, announcements, student/staff docs, imports/exports and learning content (module-specific policy). Generated path school/campus/entity/file/sanitized name; never arbitrary client path, public URL or signed Supabase URL returned. Metadata staged then finalized after validation, replace reference atomically, retry orphan/obsolete cleanup after retention. Validate content signature, MIME, measured size, checksum, reject unsafe archive/active HTML/SVG. PDF.js version-matched local worker, authorized PDF/image preview/stream; Office file download attachment only. Use no-store and safe Content-Disposition; Range where supported. 5 MiB result and 12 MiB notice limits are exact; >limit reject. Add explicit per-type limits for other documents before release.

**Hosting constraint:** Vercel Functions default request body cap is 4.5 MB, below 5/12 MiB limits. Do not silently shrink required file limits or bypass the same-origin rule. Implement authenticated upload sessions with chunks comfortably below cap (e.g. 2 MiB measured body), checksum, ordered/deduped chunks, time-limited staging and durable server finalization/validation; store chunks privately server-side without depending on ephemeral process memory. Stream download or authorized range requests. Verify deployed boundary at exact 5/12 MiB and over by one byte; if necessary use suitable Node/container host that supports full streaming and ingress. A 20 MiB Vercel beta is not a default production guarantee. [Vercel limits](https://vercel.com/docs/functions/limitations), [request limit](https://vercel.com/docs/errors/function_payload_too_large).

## 8. Offline and sync requirements

Offline scope is selective:
| Workflow | Offline behavior |
|---|---|
| Student/class roster | Authorized cached projection; safe changes/drafts queued, dependent order enforced, pending invite activation |
| Fee counter | Record cash provisional operation with exact amounts, unique ID and queue; final receipt only after server commit, no offline bank/wallet settlement |
| Student attendance | Mark approved cached class and session; show pending/conflicts; reconnect validates permissions and active enrollment |
| Timetable, test schedule, result/announcement | Read authorized cached metadata; safe drafts and file staging only if quota/encryption allow, no remote publish claim |
| HR/payroll, gateway, approval, roles, exports of uncached data, high-risk finance | Online only for commit/approval; no privileged offline authority |
| Reports | Local scoped cached figures labeled last synced, not final or live; reconcile online |

Dexie IndexedDB partitioned by school/actor/device. Sensitive projections encrypted at rest with Web Crypto AES-GCM and passphrase-wrapped key on approved device; unlocked keys in memory; avoid plaintext sensitive indexes, search decrypted authorized records. No service keys, raw passwords or auth tokens in DB/localStorage. Initial online enrollment, offline lease (24h proposed, configurable shorter), revocation rechecked online. Shared devices offline disabled by default. Logout/school/role switch warns pending writes, securely locks/clears previous scope; never silently discard pending mutations. Browser persistence best effort; quota detection, explicit write errors and safe recovery, no durability guarantee against OS eviction.

Outbox record: mutationId, stable entityId, tenant/actor/device scope, operation, payload, base version, sequence, timestamp, prerequisites, tries, last error, states queued/syncing/retry/conflict/blocked/acknowledged. Local projection and outbox single IndexedDB transaction. Foreground sync launch/focus/online/after mutation/manual/every 30s while open, own-origin health (navigator.onLine advisory). Use supported Background Sync only as enhancement. Single runner/cross-tab lock, bounded batch, dependency order (class→enrollment→invoice→payment; file→publication). Replayed same mutation returns canonical same receipt; different payload for same ID rejects. Server commits business operation, audit, receipt and journal atomically. Retry network failures with backoff/jitter; auth failure waits for reauthentication; invalid/forbidden blocked. Pull paginated scoped change journal with monotonic commit-order cursor locked per school; atomic local apply, tombstones for eligible deletions/retired records, rebase snapshot after retention, no resurrecting archived/tombstoned record or overwriting unresolved local edits. Finance/attendance version conflicts require explicit resolution; never last-write-wins posted financial records. No credentials in last 100 diagnostic entries.

Service worker caches only public versioned app shell/assets, never authenticated HTML, RSC/API responses, auth requests or private files. Offline fallback rendered from authorized local projection, not uncached Next RSC routes. Fresh install requires online enrollment/assets. File drafts encrypted if quota permits, pending upload and not published. Optional private download caching separately approved, retention/lease; no misleading access after role revocation. Sync screen exposes last successful sync, pending counts by entity, per-entity pause, dependency block, retry, conflict, storage/quota, device and safe history; no backend URLs or key inputs.

## 9. Hosting, scaling and commercial readiness

Initial recommendation Supabase Pro (one shared production project with tenant isolation) and Vercel Pro for Next.js server/API, subject to upload tests. Separate local/dev/staging from production; seed synthetic data only. Supabase published base $25/month and Vercel Pro $20/month for one deploying seat, estimated $45/month before extra usage, taxes, staging compute, messaging, object backups and labor. Supabase Free for development only (pauses after low activity); Vercel Hobby noncommercial. AWS Amplify Gen 3 alternative with managed PostgreSQL/Auth/hosting, $20/month published Pro base, capacity/disk allowances, sleep/wake, overage pause risk and S3 separate; evaluate actual workload, upload limits, backup/recovery, regions and migration. AWS RDS/Aurora/S3/compute for dedicated-control customer needs later. No provider account creation or paid deployment implied.

Choose data region after real latency test from Pakistan and school-approved location/contract; Supabase lists Mumbai, compare Singapore. Region changes require migration. Use indexes, scoped SQL aggregates, cursor pagination, pooling, bounded imports, report workers, monitoring and billing alerts. Starting load baseline: 2,000 students per school, 24,000+ invoice/payment/allocations, 500 classes, 5,000 academic records plus year attendance; test low-end devices and multiple tenants. Proposed p95 online read <2s and local search <300ms for typical dataset under test conditions, validate via measurement; p95 batch/job target agreed after realistic pilot. No guaranteed SLA before test. Backup DB and separate Storage object backups (database snapshots exclude storage blobs), encrypted off-site retention, staged restore drill and documented RPO/RTO with school. Incident response, access revocation, data exports/deletion within lawful retention, security patching and support policy.
Sources: [Supabase price](https://supabase.com/pricing), [Vercel Pro](https://vercel.com/docs/plans/pro-plan), [AWS Amplify](https://aws.amazon.com/amplify/pricing/), [Supabase backups](https://supabase.com/docs/guides/platform/backups), [regions](https://supabase.com/docs/guides/platform/regions), [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).

## 10. Repository structure and implementation handoff

Keep the existing repo and migrate; do not create a second duplicate product if a working Next.js repository already exists.

```text
src/
  proxy.ts
  app/
    fonts/
    globals.css
    [locale]/
      layout.tsx                     # only React root layout
      loading.tsx / error.tsx / not-found.tsx
      (auth)/login / setup
      (admin)/
        layout.tsx                   # verified admin shell + six bottom tabs
        page.tsx                     # Home/student search
        students/[id]/ admissions/ guardians/ families/ attendance/
        history/ fees/ accounts/
        classes/ staff/ timetables/ tests/
        results/ assessments/ report-cards/ question-bank/
        announcements/ diary/ communications/
        summary/ dashboard/ analytics/classes/ reports/
        hr/ payroll/ expenses/ inventory/ cards/
        bulk-import/ settings/sync/ settings/roles/ audit/
      offline/page.tsx               # generic public shell, no PII
    api/v1/                          # independent of locale
  components/{layout,ui,students,fees,attendance,academic,files,charts,pwa,modules}/
  features/                          # client hooks and workflows
  lib/{auth,authorization,db,domain,services,schemas,i18n,offline,sync,storage,import-export,utils}/
  lib/supabase/{server.ts,database.types.ts}
  types/
public/{manifest.webmanifest,sw.js,icons,pdfjs,offline-assets.json,.well-known/}
supabase/{config.jsonc,migrations,seed.sql,tests}/
scripts/{copy-pdf-worker.mjs,build-pwa-assets.mjs}
tests/{unit,integration,e2e}/
.github/workflows/ci.yml
docs/{PRD.md,architecture.md,api-contract.md,permissions.md,migration-plan.md}
.env.example / .gitignore / next.config.ts / package.json / package-lock.json
```

Each feature vertical slice includes migration, API, permission, UI, validation, error/empty/loading states, offline policy, audit, tests and documentation. Use feature branches, code review and CI; do not commit keys, school data or private backups. No fake implementations or “done” based on file existence. Confirm current worktree and existing code before changing. See technical annex for preserved runnable setup and packaging conventions.

## 11. Legacy migration and compatibility plan
1. Inventory active repo/build/database/legacy Expo local exports, identify gaps without assuming implementation. Snapshot database and files; verify restore in isolated staging.
2. Create explicit school/campus/academic year mapping; backfill school/campus IDs before NOT NULL/FKs. Resolve duplicate class/identity data and invalid reference rows with administrator, never infer tenant ownership.
3. Retain stable legacy student/class IDs mapped to admission records/enrollment. Add unique admission numbers, normalize email and guardian fields; require confirmed duplicate mapping. Preserve historical class/payment references.
4. Generate invoices for legacy fee periods using verified period amounts/snapshots where available; map actual posted payments/collected amounts to allocations. Do not infer full settlement from a payment row. If original billed amount unavailable, flag reconciliation; never invent debts. Convert legacy 0–11 months safely. Deduplicate by approved reconciliation; retain provenance, dates and amounts, original IDs, discrepancy report and admin sign-off. Do not delete legacy rows until backup and migration verified.
5. Replace plaintext credentials/auth storage with verified invite/reset or pending status; do not migrate passwords. Keep existing student's permitted own record access if portal exists; update fee status to invoice balance, no new portal UX.
6. Migrate file records/legacy public URLs, validate verified private objects and audience; old all-class marker becomes explicit audience. Preserve original class broadcasts only if school authorized. Add structured individual result model separate from class documents.
7. Add role/permission and cross-school FKs; apply grants/RLS, test server queries with two synthetic tenants. Backfill journals/cursors, ensure idempotent migration and no stale client resurrects records; staged read-only/parallel reconciliation before cutover.
8. Approved cloud changes only after staging tests, backup and rollback/forward migration plan. Never run destructive reset on production. Keep transitional fields until reconciled and remove only after owner approval.

## 12. Delivery roadmap, dependencies and release gates
Indicative schedule depends on current repo and developer availability; do not commit fixed dates until audit. A secure pilot can be ~8–12 full-time weeks from early scaffold; parity modules 4–6 months or more.

| Phase | Deliverables and dependencies | Gate |
|---|---|---|
| 0 Discovery | Audit repository/current schema, confirm branch/school workflow, permission matrix, fixtures, migration plan; create backlog | Scope accepted; existing implementation vs plan separate |
| 1 Foundation P0 | Next/Turbopack localized shell, six nav, tenancy, campus, session/RBAC, private DB, CI, synthetic schools | Two-tenant tests, build, no secret/client Supabase |
| 2 Student and fee P0 | Year/class/subjects, enrollment, guardian/family, import, invoices + allocations + receipt/history + closing | Finance fixture; monthly grid, safe migration, cashier close |
| 3 Offline & attendance P0 | Trusted device/local projection, outbox/journal/conflicts, offline student/register/cash, sync settings | Close/reopen/reconnect, duplicate/no overwrite; roles and cache isolation |
| 4 Academic / comms P0/P1 | Test schedules, result file, notices/expiry, reports, basic structured exams, admin timetable, mark/grade/report cards and diary | File limits, permission, marks/publish, accessible UI |
| Pilot | Staged HTTPS deploy, real-device install, backup/restore, staff training, 30-day assisted one/two school pilot after approval | Reconcile one fee cycle; correct attendance; measurable staff feedback and security |
| 5 Competitive P1 | Admissions pipeline/rollover, campus rollup, staff leave, ID cards/QR, email/SMS/WhatsApp, advanced reports, expense and payroll | Audited approvals; user adoption and validated costs |
| 6 Expansion P1/P2 | Bookshop/inventory, gateway, question bank/content library, AI report tools and scheduling, optional hardware and branded packaging | Integrations contracted/tested, privacy review, no direct credentials, no autonomous risky actions |

Prioritize vertical slices rather than superficially building every module. Feature flags / per-school entitlements for P1/P2. Any integration outside confirmed credentials/environment stays disabled. Sell the fee + attendance pilot before completing all parity features.

## 13. Acceptance & quality gates
- Functional: each FR acceptance fixture passes; administrative screens enter/validate/edit/archive according to stated business rules. Verify empty/no-results/error/draft/approval/pending/partial/failed states, stable IDs and import/export compatibility; class delete/reassign guard; exact file boundaries; notice expiry while app closed; finance balances and reports.
- Role/tenant: two schools, two campuses, multiple roles, forbidden UUIDs, spoofed request school/role, stale membership, revoke, CSRF, direct grant/RPC/storage access denied, private file and export scoping, role-derived report/AI access. Browser trace and bundles contain no Supabase secrets/calls; no PII or credentials logged.
- Finance: invoice generation concurrency/dedup, partial/multiple payments, advances/unallocated, retry lost response, reversal partial and full, period change, archive/reassign, close/cash discrepancy, gateway wrong amount/signature/replay/refund sandbox only; assert immutable postings and balances.
- Offline: first online enrollment, trusted device encryption/lease, device clock skew, unauthorized cache access, logout/switch pending warning, reload, storage quota/eviction, queued mutation/reconnect, duplicate ID mismatch, concurrent edits, stale role, dependencies and per-entity pause, version conflicts, cursor rebase, lost ACK, file staging and cleanup; no payment confirmed until server posting.
- Academic: overlap constraints, timetable date/time pairing, invalid marks/max, absent vs zero, grading boundary, publish/withdraw, individual authorization, no class-wide mark leakage.
- HR/stock: approval separation, payroll period duplicate, disbursement link, count/return/dedup, stock and finance reconcile, unauthorized role denied.
- Privacy: student data minimized, contacts verified, notifications opt-in/approved, no unapproved biometric collection, safe export, log scrubbing, object/DB backup recovery; no real school records in test/AI/demo or exported outside authorized audience.
- Performance/accessibility: load test stated baseline, virtualized tables, pagination, batch/import/export, no NaN or N+1, responsive 320/360/390/mobile/desktop, accessible focus/hit areas/contrast, RTL if enabled, print/paper, browser fallback.
- Release: lint/typecheck/unit/integration/e2e/db tests pass, Next16/Turbopack, no extra middleware/root layout, private server secrets; deployed HTTPS and worker update safe with pending changes; Android Chrome/TWA and Windows Edge/MSIX check; iOS Safari home-screen and optional wrapper verified on real device, App Store approval separately tracked. Restore test and support/runbook ready. No live data or payment credentials before pilot authorization.

## 14. Open product decisions (defaults for implementation planning)
- Final product name/logo, school types, enrollment ID format, academic year and grade policy; set configurable defaults, do not import board rules without confirmation.
- Fee period scope, sibling discounts, due date/late rules, refunds and approval authority, opening balance reconciliation; maintain conservative transaction rules from this PRD.
- Staff/expense approval levels and payroll calculation confirmed by school accountant; no automated tax/legal assumptions.
- Student portal preservation if actual repo contains it; do not expand it. Parent/teacher/family application specifications separate.
- Offline lease and device policy; which fields allowed offline; school data retention, consent and hosting jurisdiction.
- Provider acceptance/region, chunked file ingress, payment merchant and messaging permissions/cost; do not fund/setup external service without approval.
- Pilot package and price, support hours/record handling. Validate operational costs rather than promising indefinite low-cost plans.


---

## Annex A — Inherited technical implementation details

The following technical controls and commands are retained from the uploaded v2 plan. Product, finance, access, offline and role rules in sections 1–14 take precedence; these are reproducible setup examples for the future codebase, not commands already run. No deployment is authorized by this document.

### A.1 Security headers (preserved baseline)

Manage in `next.config.ts` using `headers()` with explicit application and service worker routes:

| Header/directive | Required baseline |
|---|---|
| Content-Security-Policy | `default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; connect-src 'self'; font-src 'self'; img-src 'self' blob: data:; worker-src 'self' blob:; manifest-src 'self'` plus reviewed script/style directives. |
| script-src | `'self' 'unsafe-inline'` only as a documented initial static-CSP compatibility exception for Next hydration scripts; no third-party script hosts, no `unsafe-eval` in production. Prefer strict per-request nonce CSP after architecture review; see note. |
| style-src | `'self' 'unsafe-inline'` if framework/chart runtime needs inline styles; minimize inline use. |
| img-src map exception | Only if future map feature enabled, explicitly add `https://tile.openstreetmap.org` to `img-src`. Do not add Supabase host to browser connect-src. |
| X-Content-Type-Options | `nosniff` |
| X-Frame-Options | `DENY` |
| Referrer-Policy | `strict-origin-when-cross-origin` (OSM attribution/valid Referer needs compatibility). |
| Permissions-Policy | Disable microphone/geolocation and camera by default; enable camera only on explicitly approved QR/barcode scanner route, not broadly. |
| Strict-Transport-Security | HTTPS production after deployment validation; never disrupt local dev. |
| Service worker | `/sw.js`: JavaScript content type, `Cache-Control: no-cache, no-store, must-revalidate`, restrictive same-origin worker CSP. |
| School/file/API responses | `Cache-Control: private, no-store`, no public CDN cache; safe Content-Disposition. |

Next.js uses inline bootstrap scripts; a static strict script policy without allowance can break hydration. The static `unsafe-inline` exception is a compromise to keep all policy headers in `next.config.ts`, not a strict XSS defense. Prefer a nonce-based CSP before production if security review requires it: Next.js expects fresh nonce/request CSP via Proxy; that is an explicit convention change requiring approval. Test CSP in report-only mode, then enforce; avoid unsafe HTML sinks, sanitize data, scan dependencies, verify no browser calls to Supabase and no secrets in build outputs.


### A.2 PWA and PWABuilder distribution

#### A.2.1 Manifest and service worker

Keep a root-level public manifest accessible without login and outside locale rewrites. Define stable app ID, name, short_name, description, start_url, scope, display standalone, colors, and real 192x192/512x512 icons including separate maskable 512 icon.

```json
{
  "id": "/",
  "name": "School Management",
  "short_name": "School Admin",
  "description": "School management and administration",
  "start_url": "/en",
  "scope": "/",
  "display": "standalone",
  "background_color": "#f8fafc",
  "theme_color": "#0f766e",
  "lang": "en",
  "icons": [
    {"src":"/icons/icon-192.png","sizes":"192x192","type":"image/png","purpose":"any"},
    {"src":"/icons/icon-512.png","sizes":"512x512","type":"image/png","purpose":"any"},
    {"src":"/icons/maskable-512.png","sizes":"512x512","type":"image/png","purpose":"maskable"}
  ]
}
```

Root layout exposes manifest metadata, Apple touch icon and theme-color / viewport safe-area configuration. Assets must exist and be tested. Register `/sw.js` at root scope in production client component under HTTPS (localhost accepted for local tests). Use versioned asset caches; pre-cache verified public shell per supported locale, local fonts and hashed build chunks; keep compatible previous cache until safe update. No caching authenticated HTML, RSC, APIs, personal files or auth requests in Service Worker Cache Storage. Never cache cross-origin OSM tiles as offline bulk maps. Network-first navigation (offline shell on failure); cache-first only for known public hashed assets. Update process waits for user acknowledgement if unsynced work or active form; migrate IndexedDB safely.

#### A.2.2 Packaging and installation

**Prerequisites:** a stable publicly reachable HTTPS origin, manifest and service worker, accessible icons, tested offline shell, public privacy policy/support page (with demo account procedure only if store review requires it). Do not include actual student data, admin credentials or server keys in packaging files or store screenshots. Use separate synthetic review account and data.

| Platform | Install / PWABuilder route | Release steps |
|---|---|---|
| Android | Chrome install or PWABuilder Android Trusted Web Activity (TWA) package | Input production URL at pwabuilder.com → evaluate PWA → Package for stores → Android → choose reverse-DNS package ID, version, signing. Download AAB for Play submission / APK if provided for testing. Host correct Digital Asset Links at `/.well-known/assetlinks.json` for actual signing certificate (Play app signing fingerprint when applicable). Test offline shell, link handling, safe area and install. |
| iOS | Safari Share → Add to Home Screen; optional PWABuilder iOS package / community-supported Swift WebView wrapper | Verify iOS generator availability at packaging time; generate wrapper if available, open on macOS with Xcode, configure bundle ID, signing, capabilities, archive/test via TestFlight, submit App Store Connect. If generator unavailable, use documented community wrapper path or Safari installation; validate WebView cookies, storage, offline behavior and safe area separately. Apple review approval is not guaranteed for web wrappers. |
| Windows | Edge installation or PWABuilder Windows package | Provide Partner Center reserved identity/publisher/version if submitting, generate MSIX/MSIX bundle as offered, sign/test on Windows, submit Microsoft Store package with listing/privacy policy. |

PWABuilder generates wrappers; it does not host the Next.js server or remove the need for internet during initial authentication and synchronization. Use platform developer accounts, signing keys protected outside Git, app privacy disclosures, store assets and platform-specific review/testing. PWA and packaged app browser engines vary; offline-cache persistence and background sync cannot be assumed equivalent. Repackage if native metadata/wrapper changes; ordinary hosted web changes generally deploy through the shared HTTPS app, subject to wrapper/store policies.


### A.3 Setup and running commands

Commands are a proposed reproducible setup for the future codebase. They do not mean the app has been built. Use PowerShell 7 or Bash; replace placeholders with your deployment details, not real secrets in documentation.

#### A.3.1 Prerequisites

- Node.js 22 LTS and npm, Git.
- Supabase cloud project (development and production separate), or Docker Desktop running for local Supabase CLI.
- HTTPS deployment environment with Node.js support and adequate upload limits.
- Android device/emulator, iPhone/Safari and Windows Edge for PWA checks; macOS + Xcode and developer program for iOS store packaging.

```bash
node --version
npm --version
git --version
docker --version   # only when using local Supabase
```

#### A.3.2 Create project (only for a genuinely new repository; do not scaffold over existing code)

```bash
npx create-next-app@16 student-fee-collector --ts --tailwind --eslint --app --src-dir --use-npm --import-alias "@/*" --yes
cd student-fee-collector

npm install next@16 react@19 react-dom@19
npm install @supabase/supabase-js server-only zod react-hook-form @hookform/resolvers pg
npm install dexie dexie-react-hooks lucide-react recharts @tanstack/react-virtual
npm install papaparse exceljs pdf-lib pdfjs-dist
npm install -D typescript tailwindcss@4 @tailwindcss/postcss@4 postcss
npm install -D @types/papaparse @types/pg vitest jsdom @testing-library/react @testing-library/jest-dom @playwright/test supabase@3
# Optional ONLY if an approved map feature is added:
# npm install leaflet
# npm install -D @types/leaflet

npx playwright install
npm ls next react react-dom tailwindcss
```

Move starter page/layout into `src/app/[locale]/`, create locale Proxy, remove `src/app/layout.tsx`, and create listed API/modules. Delete obsolete `middleware.ts` if porting. Replace any generated external font loading with local assets; install and configure the service worker separately (do not use a webpack-only PWA plugin). Create `scripts/copy-pdf-worker.mjs` to copy package-matched PDF worker/assets before build and `scripts/build-pwa-assets.mjs` to generate safe shell assets after build. Implement both scripts and verify offline fallback before enabling related scripts.

Tailwind 4 configuration:
```js
// postcss.config.mjs
export default { plugins: { '@tailwindcss/postcss': {} } }
```
```css
/* src/app/globals.css */
@import "tailwindcss";

@theme {
  --color-brand-600: #0f766e;
}
```

#### A.3.3 Environment variables

Create `.env.example` and copy to `.env.local`. Do not commit `.env.local`; commit only placeholders. Windows PowerShell: `Copy-Item .env.example .env.local`. Bash: `cp .env.example .env.local`.

```dotenv
# Server only; NEVER prefix these with NEXT_PUBLIC_
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_SERVICE_ROLE_KEY=REPLACE_WITH_NARROW_PRIVILEGED_SERVER_KEY
DATABASE_URL_RUNTIME=REPLACE_WITH_RESTRICTED_NON_BYPASSRLS_POSTGRES_CONNECTION
SUPABASE_AUTH_KEY=REPLACE_WITH_SERVER_ONLY_AUTH_PUBLISHABLE_OR_ANON_KEY
APP_ORIGIN=http://localhost:3000
CRON_SECRET=REPLACE_WITH_RANDOM_SECRET
APP_SESSION_HOURS=12
DEFAULT_SCHOOL_TIMEZONE=Asia/Karachi
DEFAULT_CURRENCY=PKR
```

Generate high-entropy secrets e.g. `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`; set through environment/secret manager rather than committing output. Production APP_ORIGIN uses final HTTPS URL. Use environment validation server-side. If leveraging local Supabase, copy actual CLI URLs/keys from `supabase status` into local env, not cloud secrets.

#### A.3.4 Supabase local development

Run Docker Desktop first. After cloning an existing repository containing Supabase config, skip `init`.

```bash
npx supabase init
npx supabase start
npx supabase status
# Add migration files, then apply ONLY to local DB:
npx supabase db reset
npx supabase gen types typescript > src/lib/supabase/database.types.ts
npx supabase test db
```

`db reset` is destructive for the local DB and loads local seed data; never run against production. Implement a synthetic development seed/admin bootstrap, not default real credentials. On Windows PowerShell 7, generated text redirection is UTF-8; if using older Windows PowerShell, explicitly write UTF-8 and validate generated types.

For reviewed cloud deployment migrations:
```bash
npx supabase login
npx supabase link --project-ref YOUR_STAGING_PROJECT_REF
npx supabase db push --dry-run --remote=YOUR_STAGING_PROJECT_REF
# after review and backup, only for the intended linked project:
npx supabase db push --remote=YOUR_STAGING_PROJECT_REF
npx supabase gen types typescript --remote=YOUR_STAGING_PROJECT_REF > src/lib/supabase/database.types.ts
```

The commands use Supabase CLI v3, which defaults database operations to the local stack; the explicit remote target is required for cloud changes. Review project ref before using migration commands. For production use controlled CI/manual approval, verified backup, database tests and staged migration roll-forward/restore plan.

#### A.3.5 package.json scripts for completed repository

```json
{
  "scripts": {
    "dev": "next dev --turbopack",
    "dev:https": "next dev --turbopack --experimental-https",
    "prebuild": "node scripts/copy-pdf-worker.mjs",
    "build": "next build --turbopack && node scripts/build-pwa-assets.mjs",
    "start": "next start",
    "lint": "eslint .",
    "typecheck": "next typegen && tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test",
    "db:types": "supabase gen types typescript > src/lib/supabase/database.types.ts",
    "db:test": "supabase test db"
  }
}
```

Use ESLint directly, not removed `next lint`. Use `next dev` / `next build` with Turbopack defaults if desired; explicit flags document the requirement. The offline build-asset script produces the public shell's build-specific asset inventory; validate it and excluded private routes during CI. Configure Playwright to start the intended local test server and use isolated synthetic credentials.

#### A.3.6 Run from existing implementation

```bash
git clone YOUR_REPOSITORY_URL student-fee-collector
cd student-fee-collector
npm ci
# Create .env.local from .env.example and populate server-only env values.
# Start local Supabase or configure your isolated development cloud project.
npm run dev
```

Open **http://localhost:3000** (redirects to /en). Test HTTPS/mobile install features locally with `npm run dev:https` and trusted certificate; service worker normally disabled during development to avoid stale caches. For end-to-end production-mode testing:

```bash
npm run lint
npm run typecheck
npm test
npm run db:test
npm run build
npm run start
```

In another terminal:
```bash
npm run test:e2e
```

For LAN-only mobile testing on the same network:
```bash
npm run dev -- --hostname 0.0.0.0
```

Open the workstation's LAN address on the phone; this plain HTTP networking is not a full PWA secure-context test. For actual PWA installation use the HTTPS deployment or trusted local HTTPS. Never expose an unauthenticated dev server to the public internet.

#### A.3.7 Production and native packaging

1. Configure isolated production Supabase project, private buckets, migration/grants, Auth and scheduled cleanup.
2. Build with `npm ci && npm run build`; run with `npm run start` on a Node host offering HTTPS, private env, proven chunked upload/request-size and streaming support, monitoring and stable domain.
3. Check public URLs: `/manifest.webmanifest`, `/sw.js`, `/en`, `/.well-known/assetlinks.json` (Android), icons; check login/cloud sync and no-store sensitive APIs.
4. Open https://www.pwabuilder.com/ in browser; supply the **deployed HTTPS app URL**, inspect warnings, generate platform packages as described in Annex A.2. No Expo EAS, Flutter build, or fake PWABuilder packaging CLI is required.
5. For a generated iOS wrapper, follow actual package README; if it uses CocoaPods, on macOS inside the generated source directory run `pod install`, open the generated workspace in Xcode, select signing/team and archive. Do not assume all wrapper versions use CocoaPods.
6. Staged rollouts: test internal Android APK/AAB track, iOS TestFlight and Windows MSIX on real devices using synthetic data; publish only after platform approval and acceptance checklist.


### A.4 Technical reference documentation

- Next.js 16 and Turbopack: https://nextjs.org/docs/app/guides/upgrading/version-16
- Proxy convention: https://nextjs.org/docs/app/api-reference/file-conventions/proxy
- Locale layout: https://nextjs.org/docs/app/guides/internationalization
- Next.js PWA: https://nextjs.org/docs/app/guides/progressive-web-apps
- Next.js CSP: https://nextjs.org/docs/app/guides/content-security-policy
- Tailwind CSS Next.js installation: https://tailwindcss.com/docs/installation/framework-guides/nextjs
- Supabase API keys and service-role bypass: https://supabase.com/docs/guides/getting-started/api-keys
- Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase grants and API hardening: https://supabase.com/docs/guides/api/securing-your-api
- Supabase CLI v3 migration and target flags: https://supabase.com/docs/guides/local-development/cli/migrating-to-v3
- PWABuilder official docs: https://docs.pwabuilder.com/
- PWABuilder packaging guide: https://github.com/pwa-builder/PWABuilder/blob/main/docs/builder/quick-start.md
- PWABuilder iOS packaging guide: https://github.com/pwa-builder/PWABuilder/blob/main/docs/builder/app-store.md
- Archived/community iOS platform repository: https://github.com/pwa-builder/pwabuilder-ios-app-store
- OSM tile policy: https://operations.osmfoundation.org/policies/tiles/

- Vercel function limits: https://vercel.com/docs/functions/limitations
- Vercel request-size limit: https://vercel.com/docs/errors/function_payload_too_large
- Supabase database backups: https://supabase.com/docs/guides/platform/backups

## Definition of done
Each phased release meets its prioritized functional requirements and acceptance gates; the complete PRD is satisfied only after the competitive and approved advanced modules are delivered and verified. No parent or teacher app is required for any management release. Security, secure financial accounting, offline synchronization, backup recovery, and file ingress are blocking criteria; PWA works independently of app-store approvals. Keep the source documents unchanged; this PRD supersedes conflicting requirements for management development.
