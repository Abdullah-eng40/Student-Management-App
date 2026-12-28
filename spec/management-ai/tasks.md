# Optional management assistance tasks

Implement the [specification](spec.md) in the sequence in [plan.md](plan.md). Complete the test tasks for the current priority before its feature tasks.

## Tests first

- [ ] T01. Set up synthetic fixtures, dependency fakes and scoped test actors wherever the acceptance scenarios require them.
- [ ] T02. Add api coverage. Use two schools, role-denied metrics, forged scope and injection fixtures. Verify isolation, tool allowlist, output provenance, data minimization and no mutation capability.
- [ ] T03. Add integration and browser coverage. Entitlement disabled rejects query, quota blocks requests, reviewable suggestions stay draft until explicit authorized action and ordinary reports still load.
- [ ] T04. Run the new tests and record expected failures for the behaviors still missing.

## Feature work

- [ ] F01. Approve provider/data handling and wire allowlisted scoped report adapters with typed arguments, evidence and quotas.
- [ ] F02. Add management UI for bounded queries and optional suggestions. Review privacy fixtures, audit and human approval handoff before activation.

## Verification

- [ ] V01. Rerun targeted tests and affected integration/browser checks. Verify access controls, retry/rollback and online/offline states where applicable.
- [ ] V02. Record acceptance results and close the applicable PRD phase gate before enabling the feature.
