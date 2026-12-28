# PWA shell, service worker and distribution tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add browser coverage. Load manifest and real icon dimensions without login. Precache both locales, disconnect and open the generic fallback. Inspect Cache Storage after visiting API/RSC/private URLs for zero private entries.
- [ ] T03. Add browser and device coverage. Update version while an edit and queued cash mutation exist; wait for explicit safe approval and keep pending IndexedDB records. Verify persistence/reopen and storage/quota handling.
- [ ] T04. Add release device coverage. Check install, safe-area, launch route, link associations and offline fallback on Chrome/Android, Edge/Windows and Safari/iOS. Verify optional native artifacts only when approved.
- [ ] T05. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Generate and check build-specific public asset inventory and localized offline shell. Configure production worker and response headers.
- [ ] F02. Link safe worker activation to offline outbox/forms. Review deployed HTTPS and HSTS before enabling final distribution settings.
- [ ] F03. Document approved packaging/signing per platform with isolated synthetic data and support/privacy materials.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
