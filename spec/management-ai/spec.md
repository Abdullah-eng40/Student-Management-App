# Optional management assistance

**Priority** P2 gated. [Management PRD](../../School%20Management%20System%20-%20Management%20Admin%20PRD.md) §5.11, §6–7 and §13.

## Entry points and boundaries

Entitled management assistant and `/api/v1/ai/query`, backed by authorized report services.

Always derive tool arguments from verified server scope and data-minimization policy. Default disabled pending entitlement, provider/data-handling review and acceptance. Restrict tool use to allowlisted read-only services.

## Requirements

- **FR-AI-001**. Answer scoped report questions from fixed tools using aggregate evidence, internal report IDs and clear filters/period. No arbitrary SQL, raw credentials or unnecessary child records reach the model.
- **FR-AI-002**. Return timetable or question-paper proposals requiring separate authorized review and publish action. Keep grading, payroll, billing, messaging and deployment decisions manual.
- **FR-AI-003**. Enforce cost/usage caps and audit, privacy and prompt-injection acceptance. Preserve deterministic report access when disabled.

## Offline policy

Online only. Cached reports follow the standard reports policy.

## Acceptance scenarios

1. **API**. Use two schools, role-denied metrics, forged scope and injection fixtures. Verify isolation, tool allowlist, output provenance, data minimization and no mutation capability.
2. **Integration and browser**. Entitlement disabled rejects query, quota blocks requests, reviewable suggestions stay draft until explicit authorized action and ordinary reports still load.

See [implementation plan](plan.md) and [ordered tasks](tasks.md).
