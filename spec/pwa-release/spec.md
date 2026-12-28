# PWA shell, service worker and distribution

**Priority** P0 shell / gated distribution. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §4, §7–9, §13 and Annex A.1–A.3.

## Entry points and boundaries

`/manifest.webmanifest`, `/icons/*`, `/sw.js`, `/en/offline`, `/ur/offline`, `/.well-known/assetlinks.json` when approved.

Cache only verified versioned public shell/assets and same-origin hashed chunks. Never cache auth, private files, APIs, RSC or authenticated HTML. Retain compatible cache until safe update. Use HTTPS and synthetic store review accounts.

## Requirements

- **Public install assets**. Provide stable ID/scope, initial `/en` route, standalone manifest, touch icon, 192/512 PNG icons and dedicated maskable icon.
- **Worker lifecycle**. Build public asset inventory and network-first navigation fallback. Cache only allowlisted asset requests, use safe previous cache and require acknowledgement when pending writes or forms exist.
- **Distribution**. Verify Chrome/Android TWA, Edge/MSIX and Safari home-screen behavior. Use PWABuilder packaging after HTTPS, privacy/support, signing, and Android asset links; optional iOS wrapper requires macOS validation and review.

## Offline policy

Only public shell assets enter the worker cache. Authorized records are handled by offline-sync.

## Acceptance scenarios

1. **Browser**. Load manifest and real icon dimensions without login. Precache both locales, disconnect and open the generic fallback. Inspect Cache Storage after visiting API/RSC/private URLs for zero private entries.
2. **Browser and device**. Update version while an edit and queued cash mutation exist; wait for explicit safe approval and keep pending IndexedDB records. Verify persistence/reopen and storage/quota handling.
3. **Release device**. Check install, safe-area, launch route, link associations and offline fallback on Chrome/Android, Edge/Windows and Safari/iOS. Verify optional native artifacts only when approved.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
