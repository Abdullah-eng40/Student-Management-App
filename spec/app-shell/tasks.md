# Next.js app shell and accessibility tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

The baseline unit and browser suites cover the core routing, tab and asset behavior. Extend them with the remaining cases below before adding the matching feature.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add unit and browser coverage. Redirect `/history?month=2026-12` to `/en/history?month=2026-12`. Verify APIs, manifest, icons and worker paths bypass Proxy. Verify `/ur/results` keeps `lang=ur` and `dir=rtl`.
- [ ] T03. Add browser coverage. At 320, 360 and 390px and desktop, traverse all six tabs by keyboard/touch, check accessible name/current page, visible focus, no horizontal overflow and unobstructed content.
- [ ] T04. Add browser coverage. Simulate unavailable preference storage and a production render. Light is the default; a saved dark selection persists on reopen. Confirm no CSP script errors or external requests.
- [ ] T05. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Use `src/proxy.ts` and the sole `src/app/[locale]/layout.tsx` as the routing foundation. Use the existing `(admin)` route group as the shared shell.
- [ ] F02. Implement shared state components and device-local preference with accessible focus, contrast and safe-area layout. Wire the verified admin session before a private module lands.
- [ ] F03. Keep the same-origin health route minimal and extend CI with staged checks as dependencies become available.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
