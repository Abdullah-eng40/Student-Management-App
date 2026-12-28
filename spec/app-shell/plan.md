# Next.js app shell and accessibility implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Use the repository root and the PRD runtime. Develop the shell with synthetic or empty public content.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **Unit and browser**. Redirect `/history?month=2026-12` to `/en/history?month=2026-12`. Verify APIs, manifest, icons and worker paths bypass Proxy. Verify `/ur/results` keeps `lang=ur` and `dir=rtl`.
2. **Browser**. At 320, 360 and 390px and desktop, traverse all six tabs by keyboard/touch, check accessible name/current page, visible focus, no horizontal overflow and unobstructed content.
3. **Browser**. Simulate unavailable preference storage and a production render. Light is the default; a saved dark selection persists on reopen. Confirm no CSP script errors or external requests.

## 2. Implement the feature

1. Use `src/proxy.ts` and the sole `src/app/[locale]/layout.tsx` as the routing foundation. Use the existing `(admin)` route group as the shared shell.
2. Implement shared state components and device-local preference with accessible focus, contrast and safe-area layout. Wire the verified admin session before a private module lands.
3. Keep the same-origin health route minimal and extend CI with staged checks as dependencies become available.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
