# PWA shell, service worker and distribution implementation plan

Follow the [feature specification](spec.md) and [tasks](tasks.md).

## Dependencies

Start from [Next.js app shell and accessibility](../app-shell/spec.md), [Trusted offline projection, outbox and sync](../offline-sync/spec.md). Land upstream contracts and authorization fixtures before enabling dependent routes.

## 1. Build the tests

Write the relevant cases before the matching feature slice. Use Vitest for deterministic rules and integration contracts, pgTAP and controlled concurrent integration fixtures for transactional invariants, and Playwright for screen and browser behavior. Use separate test roles and synthetic records. Capture expected failures before coding each slice.

1. **Browser**. Load manifest and real icon dimensions without login. Precache both locales, disconnect and open the generic fallback. Inspect Cache Storage after visiting API/RSC/private URLs for zero private entries.
2. **Browser and device**. Update version while an edit and queued cash mutation exist; wait for explicit safe approval and keep pending IndexedDB records. Verify persistence/reopen and storage/quota handling.
3. **Release device**. Check install, safe-area, launch route, link associations and offline fallback on Chrome/Android, Edge/Windows and Safari/iOS. Verify optional native artifacts only when approved.

## 2. Implement the feature

1. Generate and check build-specific public asset inventory and localized offline shell. Configure production worker and response headers.
2. Link safe worker activation to offline outbox/forms. Review deployed HTTPS and HSTS before enabling final distribution settings.
3. Document approved packaging/signing per platform with isolated synthetic data and support/privacy materials.

Use same-origin API and central server-side checks for protected operations. Add validation, audit and accessible loading, empty, error and forbidden states to the applicable paths.

## 3. Verify the release gate

Rerun the test suite for this slice, including denial cases and any required staging or device checks. Verify the [offline policy](spec.md#offline-policy) and record results against the [PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) release gate before enabling access.
