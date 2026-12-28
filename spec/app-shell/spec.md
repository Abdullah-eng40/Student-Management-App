# Next.js app shell and accessibility

**Priority** P0. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §4, §7, §10, §13 and Annex A.1.

The repository already contains the locale scaffold, navigation, headers, health endpoint and starter checks. Remaining shell work covers authenticated entry, shared state design and theme selection.

## Entry points and boundaries

`/`, `/history`, `/classes`, `/results`, `/announcements` and `/summary` under each locale. `/api/v1/health` reports process liveness only.

All baseline content is public and contains no school records. Protect the management layout and domain operations before exposing private content. Use the provided UI tokens and show school/campus context during consequential workflows.

## Requirements

- **Localized routing**. Redirect unprefixed paths to English with the query intact. Keep `/ur` right-to-left and exclude same-origin API and public assets from locale redirects.
- **Management navigation**. Keep the six equal-width bottom tabs, visible short labels at 320/360px, full accessible names, safe areas and keyboard focus. Add new modules under those tabs.
- **Accessible states**. Use one layout for light and explicit persisted dark preference. Build shared loading, error, empty, forbidden and offline cues. Keep clear text for pending and conflict states.
- **App checks**. Use Next.js 16 App Router and Turbopack, strict TypeScript, React 19, Tailwind 4 and Node 22. Verify lint, typecheck, Vitest, production build and Playwright in CI.

## Offline policy

The public fallback carries no record data. Install and worker behavior belongs to pwa-release.

## Acceptance scenarios

1. **Unit and browser**. Redirect `/history?month=2026-12` to `/en/history?month=2026-12`. Verify APIs, manifest, icons and worker paths bypass Proxy. Verify `/ur/results` keeps `lang=ur` and `dir=rtl`.
2. **Browser**. At 320, 360 and 390px and desktop, traverse all six tabs by keyboard/touch, check accessible name/current page, visible focus, no horizontal overflow and unobstructed content.
3. **Browser**. Simulate unavailable preference storage and a production render. Light is the default; a saved dark selection persists on reopen. Confirm no CSP script errors or external requests.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
