# AGENTS.md — School Management Admin

**Scope:** Entire repository. Applies to every human and AI coding agent working on this Next.js school management application, including Codex and Antigravity. The agent is an implementer, not an independent product owner.

## 1. Non-negotiable quality rules

- **Correctness, security and data integrity before speed.** A working-looking UI is not a working feature.
- Implement only the requested, approved behavior. Never invent requirements, endpoints, data models, credentials, features, integrations, translations, test results or business rules.
- Read the existing code before editing. Reuse suitable components, services, utilities and conventions; do not build competing solutions.
- Prefer the smallest complete, maintainable vertical slice. Do not introduce unnecessary abstractions, dependencies, global state, duplicate components, or unrelated refactoring.
- Do not silence TypeScript, lint, test, RLS or security failures to make a change pass. Never fake a successful response, receipt, sync, report or production action.
- Protect the work already present in the checkout. Never overwrite a user's uncommitted changes, reset history, force-push, remove existing migrations or delete data without explicit authorization.
- Do not deploy, connect a production database, enable an external provider, send communications, merge a pull request or execute destructive migrations merely because a feature was requested. Use local or authorized isolated test environments.

## 2. Sources of truth and scope

Before any implementation, read:

1. This file and any more specific applicable AGENTS.md within the directories being changed.
2. [Management Admin PRD](School%20Management%20System%20-%20Management%20Admin%20PRD.md), particularly the relevant functional requirements and phase gates.
3. [Feature index](spec/README.md) and the target feature's `spec/<feature>/spec.md`, `plan.md` and `tasks.md`, in that order.
4. [Design system](design/design-system/MASTER.md), [design handoff](design/README.md) and [screen index](design/screen-index.json) when modifying UI.
5. Existing implementation, tests, database migrations and package scripts relevant to that change.

The PRD governs product behavior, security, business logic and release priority. The reviewed feature specification provides detailed acceptance criteria; the plan and tasks implement them. The premium v3 handoff governs the visual design. The latest approved visual decision is white-first, headerless and Apple-inspired; it overrides older visual descriptions and Figma canvas styling, not finance or security requirements.

The scope is the **management/school admin application** and shared backend services. Do not add a separate teacher, parent or student app; preserve any existing compatible routes without expanding their scope.

If documents or code disagree, identify the conflicting passages and follow the latest explicit owner decision that resolves the conflict. Do not silently invent a new policy or change the PRD. Ask for clarification only when the unresolved choice affects requirements, security, money, data integrity or an irreversible action. Continue independent, reversible work where possible.

## 3. Spec-driven development workflow

Every feature follows the repository's existing structure:

```text
spec/
  README.md
  <feature>/
    spec.md     # behavior, FR IDs, permissions, acceptance criteria
    plan.md     # design, dependencies, implementation and test approach
    tasks.md    # ordered test, implementation and verification tasks
```

### Required sequence for every feature

1. **Inspect:** check repository status, relevant files, dependencies, existing tests and the feature's current priority. Do not assume a scaffold is implemented.
2. **Define:** identify the exact FR IDs, entry points, roles, tenant/campus scope, expected behavior, and acceptance criteria. For a new or changed requirement, update or propose its spec before coding; ask for owner approval on scope expansion.
3. **Plan:** outline the affected routes, components, services, data contracts, migrations, failure states and tests. Keep the plan consistent with the approved architecture.
4. **Test first:** add or update meaningful acceptance and regression tests, use synthetic fixtures, run the targeted tests and record expected failures for missing behavior. If a test already passes, inspect whether the feature is implemented rather than adding unnecessary code.
5. **Implement:** complete the narrow vertical slice in task order. Add only the approved behavior, including relevant security, error states and accessibility.
6. **Verify:** rerun targeted tests, run all applicable broader checks, inspect the diff, and test the actual entry point users will use.
7. **Record:** update the existing tasks.md honestly; check off only tasks whose acceptance criteria passed. Document pending manual/device/staging verification, blocker, and what evidence is still required.

Do not skip prerequisite tasks, start future-priority modules, turn placeholders into misleading functional screens, or mark a feature complete based solely on generated code.

## 4. Architecture and framework conventions

- Required stack: Next.js 16 App Router / Turbopack, React 19, strict TypeScript, Tailwind CSS 4, Node.js 22 LTS, npm with the existing lockfile, Supabase PostgreSQL/Auth/private Storage, and PWABuilder for Android/iOS/Windows when release gates pass.
- Follow the dependencies and versions actually present in package.json and package-lock.json. Add PRD-approved libraries only when their feature needs them; do not silently switch framework/provider or perform unrelated major upgrades.
- Route locale redirects through `src/proxy.ts`, never introduce `middleware.ts`. Keep the sole visual root layout at `src/app/[locale]/layout.tsx`; no competing `src/app/layout.tsx`. Validate locale, await asynchronous route params, preserve query strings, and bypass locale redirects for API routes, Next.js assets, public icons, manifest, worker and well-known paths.
- Keep the existing `(admin)` route group and six-tab shell. Preserve locale-aware navigation and existing route contracts. Place new workflows in the responsible feature and owning tab.
- Default to Server Components for server-rendered screens; make small Client Components only where browser interaction, local preference or trusted offline storage requires them.
- Route Handlers under `/api/v1` are independent of locale. Validate request data at the boundary; call typed domain services and repository functions. Do not place DB queries or business rules inside presentation components.
- Centralize server-only Supabase access at `src/lib/supabase/server.ts` with appropriate `server-only` boundaries. Server Components and API handlers must share the same authorized service layer rather than duplicate authorization and financial logic.
- Use same-origin HTTPS APIs from browser and packaged PWA. No external CDN/font/map calls or static-export architecture. Self-host approved assets and licensed fonts. Preserve CSP and security headers; changes require a reviewed reason.

## 5. Code quality and maintainability

- Strict TypeScript: use explicit, meaningful types at public boundaries, discriminated unions for states, and runtime validation for untrusted input (use Zod when the feature adopts it). Avoid `any`, unsound casts, non-null assertions, `@ts-ignore`, blanket ESLint disables and unchecked JSON. Document narrow exceptions only when unavoidable.
- Use descriptive names, focused functions/components, explicit return contracts, shared constants and pure functions for deterministic business logic. Avoid magic values, repeated fee math, deeply nested conditions and unnecessary coupling.
- Keep dependency direction clear: UI → API boundary → domain service → scoped repository/transaction. Separate browser-only code from server-only modules. Do not import server secrets into shared client graphs.
- Use semantic HTML, stable React keys, predictable controlled forms and explicit error/loading/pending states. Do not mutate React state directly, trigger uncontrolled side effects during render, or rely on effects to compute simple derived data.
- Handle every asynchronous failure intentionally, with useful user-facing messages and safe structured server logs. Never log raw credentials, session IDs, sensitive payloads or student records. Avoid empty catch blocks, swallowed errors, unbounded retries and misleading optimistic success.
- Use pagination and indexed queries; avoid N+1 requests, fetching entire school datasets to a browser, excessive re-renders, unnecessary blocking dependencies and unbounded background loops. Measure performance before adding complex caching.
- Write comments to explain security, financial invariants or non-obvious decisions, not restate obvious code. Keep public interfaces and affected documentation synchronized with changes.

## 6. Security, privacy and tenant isolation (release-blocking)

- Default deny. On every private request, verify authenticated actor, active school, campus, capability and resource scope on the server. Never trust client-supplied actor, school/campus context, roles, entitlements, ownership or resolved object IDs. Protect exports, attachments, RPCs and offline sync as strictly as regular API routes.
- Use a fresh production Supabase project with restricted policies. Do not reuse the old Expo demo's public all-row RLS policies.
- Sensitive tables belong in private schema or must be inaccessible to the Data API. Revoke inappropriate PUBLIC, anon and authenticated grants and RPC execution; enforce RLS and intentional default privileges. Normal app transactions use a least-privilege, non-BYPASSRLS, non-owner database role with verified transaction-local context; use parameterized SQL, schema-qualified functions and fixed search path. Prefer SECURITY INVOKER. Use FORCE RLS where appropriate.
- The service-role key bypasses RLS. Reserve it for narrowly authorized server-only Auth, private Storage and back-office operations. Never use it as an unscoped general-purpose tenant query path and never expose it in NEXT_PUBLIC variables, code, commits, logs, browser responses or client bundles.
- Use secure opaque session cookies (HttpOnly, Secure in HTTPS environments, appropriate SameSite, Path=/), hashed session storage, expiry/rotation and server-side revocation checks; validate mutation Origin/CSRF including logout, enforce rate limits, and prevent self-assigned roles.
- Validate input lengths, enum values, IDs, relationships, amounts, file sizes/type/content and authorization server-side. Parameterize SQL; sanitize/render untrusted text safely; prevent XSS, injection, traversal, CSV formula injection, enumeration and IDOR.
- Store all student/private files in restricted Storage and deliver through authorized same-origin endpoints. No public result-file URLs or browser Supabase client, direct signed URLs, auth tokens or Realtime channel. Cache only approved public assets and minimal authorized projections.
- Use synthetic names, IDs and transactions in development, tests, screenshots, demo and CI. Never seed real student/guardian/staff financial or personal data into development or public repositories. No passwords in enrollment or imports. Do not collect sensitive eligibility data outside approved requirements.
- Security tests must include anonymous denial, School A vs School B isolation, Campus A1 vs A2 restrictions, permissions by role, spoofed IDs/scopes, revoke/expiry, and inaccessible exports/files. Security failures block release.

## 7. Database, accounting and import integrity

- Database migrations are versioned, reviewed and reproducible; use forward migration for applied schema. Include tenant-scoped keys, composite foreign keys, constraints, unique operation IDs, indexes, and transactions that enforce invariants even when UI is bypassed. Never let archive/delete cascade into posted financial history.
- Use stable IDs, UTC timestamps and school-local calendar dates for billing periods; local defaults PKR and Asia/Karachi are configurable according to the PRD. Use integer minor units or exact PostgreSQL numeric arithmetic, never floating-point currency math.
- Posted financial entries and receipt numbers are immutable. Approvals, reversals/refunds and corrections are audited compensating events. Do not toggle a paid month, edit/delete a posted receipt or fabricate historical invoices.
- Invoice creation and payment posting must be transactional, tenant-scoped and idempotent. Lock the relevant records, validate current balances and rule-dependent allocations, record ledger/audit/outcome together. Same operation ID and same fingerprint returns the same result; changed fingerprint is rejected.
- Required fee fixture: PKR 5,000 invoice; post PKR 2,000 → partial and PKR 3,000 due; lost-response retry → same posted receipt; post a new PKR 3,000 → paid; approved reversal of that payment → PKR 3,000 due with original receipts preserved. Cross-tenant, invalid, over-allocation and concurrent operations must not corrupt balances.
- Do not treat future-period billing as unrestricted. Follow approved fee policy and effective dates. Any locally regulated release schedule or statutory waiver rule must be confirmed with the school before real use; do not assume one policy applies to every school.
- Display pending local payments separately from posted cash, receipts and totals. A final receipt exists only after confirmed server commit. Canceling or reprinting does not change ledger state.
- Import admission identifiers and phone/contact strings as text; preserve leading zeros. Headerless/pasted data needs an explicit confirmed mapping. Reject credential-bearing legacy imports and ambiguous collisions rather than guessing or merging. Preview, validate, authorize, reconcile counts and use repeat-safe batches; no silent partial success.

## 8. Offline-first and PWA behavior

- Offline capability is limited to approved workflows on trusted, enrolled devices. A signed-in browser or installed icon does not establish offline readiness. Shared devices are offline-disabled by default.
- Partition local state by verified school, actor and device. Minimize cached fields; encrypt sensitive local data using approved Web Crypto design, protect keys and enforce lease, lock and revocation. Preserve pending work safely during role/school switch, logout or storage failure; never silently clear or relabel it.
- Atomically commit local projection and outbox, assign unique operation ID, persist dependencies and base version, replay through typed authorized APIs, fingerprint mutations and reconcile ACK loss. Use retry backoff and one foreground sync runner across tabs; optional Background Sync is not a universal prerequisite.
- Explicit state model: pending, syncing, posted, retryable error, needs-auth/forbidden, conflict. Display last successful sync and stale offline data. Keep conflicts actionable and never overwrite unresolved local edits silently.
- Do not permit privileged actions, gateway settlement, final publication or final receipts offline. Revalidate authorization, scope, policy and balance at replay. Pending operations from Campus A must never be posted or counted under Campus B.
- Cache only approved public shell/assets; never cache authenticated API, private pages, attachments, credentials or session responses as public assets. Version caches and avoid unsafe update/uninstall while unsent operations exist.
- Before pilot: on the intended long-lived HTTPS origin, install on the target device, open the installed icon online, enroll/sync and verify local storage, run a synthetic offline/reconnect condition with one receipt, then verify actual printer output. Keep PWABuilder and OS packaging as separately gated deliverables.

## 9. UI/UX and accessibility quality

- Use the premium v3 Apple-inspired design in `design/`: white/light default even when the OS prefers dark; optional Dark in Settings → Appearance with safe persistence and fallback to Light. Themes share identical information architecture, roles and business logic.
- Use semantic design tokens from `design/design-tokens.css` rather than hardcoded per-screen colors. Follow typography, whitespace, grouped lists, thin separators, neutral surfaces, restrained blue primary accents and semantic success/warning/error styling. No decorative gradients, cluttered card grids, arbitrary colored chips, emoji icons or unrelated redesigns.
- Preserve six bottom tabs: **Home, History, Class, Result, Notice, Summary**; keep the existing routes. Visible and accessible names must agree (including Notice). At nested routes, correctly mark the owning tab, preserve the locale and expose the current page.
- No repeated school name/logo/initials/Online/campus/year header. Begin with a proper page title; show school/campus/period only when materially needed to prevent mistaken operations or on required printed documents.
- Support 320, 360, 390px mobile, tablet and desktop; responsive CSS/grid/flex, safe areas, scrolling and keyboard access. No fixed mockup coordinates, horizontal overflow, compulsory desktop sidebar or obstructed controls.
- WCAG 2.2 AA target: semantic landmarks, labels, readable focus, logical tab order, 44px touch targets where practical, accessible names, status announcements, reduced motion and no color-only meaning. Use secondary text on non-white light surfaces where muted does not meet 4.5:1. Use a contrasting on-accent focus ring on solid accent buttons; sticky bars must not hide keyboard focus.
- Preserve English-first and Urdu RTL support; use established i18n patterns, logical properties, correct `lang`/`dir`, safe mixed-script names and LTR identifiers/amounts. Test actual Urdu PDF and A4 output where applicable, not just the browser preview.
- Every relevant screen includes meaningful loading, empty, success, error, forbidden, offline/pending and conflict states. Never expose a fake action as implemented. Validate important errors near their fields and keep the user's input when retry is safe.

## 10. Testing and verification gates

Use the repository's actual scripts. For the current baseline, Node.js 22 and the committed npm lockfile are required.

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Windows PowerShell if script execution is restricted: use npm.cmd and npx.cmd. Do not bypass OS security or substitute an unverified command. As database features land, run the relevant local Supabase/pgTAP, integration and migration tests defined in the approved feature plan. Do not invent a passed check or run writes against production.

| Test layer | Required coverage when applicable |
| --- | --- |
| Unit | Pure calculation/validation, date/locale behavior, state transitions, edge cases |
| Component | Forms, loading/error/empty/disabled states, labels, keyboard and focus |
| API/integration | Validation, access denial, scoped data, transaction rollback, concurrency, repeat requests |
| PostgreSQL/pgTAP | Constraints, RLS, privilege denial, cross-tenant/campus isolation, replay/atomicity |
| Playwright | Real navigation and workflows, mobile/desktop, both themes, Urdu RTL, security/error cases |
| Actual device/pilot | PWA install, storage readiness, offline replay, print/reprint and authorized recovery drills |

- Add regression tests for bugs. Assert externally observable behavior and financial/authorization invariants, not implementation details or meaningless snapshots.
- Do not weaken assertions, skip failures, mock away the boundary being tested, edit expected values to match a bug or report a mock as a verified external service.
- Run targeted tests during development and all affected quality gates before handoff. Inspect failures rather than ignoring them. Distinguish a code failure from a missing environment, dependency, device or external approval.
- Required gate failures mean **not complete**. Document any unrun test with reason and remaining validation; do not mark the release ready or enable real data.

## 11. Git, review and delivery

- Inspect `git status` and the relevant diff before starting and before handoff. Keep changes scoped, preserve unrelated work, follow existing branch conventions, and do not commit secrets, real data, generated caches or unnecessary binaries.
- Do not arbitrarily overwrite root or feature specs, regenerate the entire repo, or rewrite history. Commit/push/open a PR only within the authorized workflow; no automatic production merge or release.
- Review migrations, authorization boundaries, data writes, retries, error states, responsive layout and documentation before finishing. Make changes reviewable, not enormous drive-by refactors.

### Required Definition of Done

All applicable items must be true before claiming completion:

- [ ] Requested behavior and FR/acceptance criteria are implemented; no invented scope.
- [ ] Relevant feature spec, plan and task status accurately reflect the implementation.
- [ ] Security, tenant isolation, privacy, money and data invariants verified with positive and denial cases.
- [ ] Accessible premium UI and all required states verified across supported layouts and themes.
- [ ] Targeted tests, lint, typecheck, unit tests, production build and applicable integration/E2E tests pass; relevant CI and device gates are recorded.
- [ ] Diff contains only intended changes, no secrets, no real data and no unexplained dependency changes.
- [ ] Remaining manual or production gates are clearly disclosed; no unverified claim of deployment or readiness.

### Completion report

Give the owner a concise factual summary:
1. Implemented scope and FR IDs, with affected files.
2. What was verified: exact commands and observed results.
3. Security, data integrity and UI cases checked.
4. Remaining blockers/unrun tests and the next approved task.

If a task remains blocked, explain exactly what is missing and continue any safe independent work. Never claim success merely because the agent generated code.
