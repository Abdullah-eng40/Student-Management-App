# Private storage, uploads and safe streaming tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add unit and integration coverage. Upload exactly 5,242,880 and 12,582,912 bytes through deployed ingress, reject each +1 byte and spoofed signatures, wrong checksum, missing chunks and expired sessions.
- [ ] T03. Add api coverage. Retry identical chunk/finalization, reject changed duplicates, verify object/reference atomicity, GET/HEAD/Range denials across tenants and safe headers. Preserve original on failed replacement.
- [ ] T04. Add browser and jobs coverage. Verify same-origin PDF worker and private preview, Office downloads only and worker cleanup after crash/expiry without retaining orphan data.
- [ ] T05. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Add private Storage metadata and staging records with scoped grants. Implement chunked ingest, finalization and durable cleanup under actual hosting limits.
- [ ] F02. Implement authorized streaming/preview and copy version-matched PDF.js build assets once the viewer exists.
- [ ] F03. Provide reusable upload client with progress/retry. Integrate result and notice type policies first.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
