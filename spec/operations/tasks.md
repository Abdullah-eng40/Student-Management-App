# Operations, audit, durable jobs and recovery tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add pgtap and integration coverage. Race job claims, simulate worker crash then expired lease, retry and converge to one result. Reject wrong worker identity and verify finance audit immutability.
- [ ] T03. Add browser and api coverage. Expose only scoped liveness/readiness and safe 100-event sync log with pause/retry controls. Redact keys, raw credentials and uploaded content from audit and health.
- [ ] T04. Add staging recovery coverage. Restore database plus private objects to isolated environment. Compare counts, tenant isolation, file checksums, journal cursor, finance fixture, RPO/RTO and support/runbook gate.
- [ ] T05. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Implement shared audit and jobs primitives, watchdogs and safe health models. Integrate sync/device views with offline-sync.
- [ ] F02. Build authorized operations controls and dashboards. Document approved hosting/load test, monitoring, backup, restoration and incident response.
- [ ] F03. Run synthetic pilot readiness checks before any production authorization.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
