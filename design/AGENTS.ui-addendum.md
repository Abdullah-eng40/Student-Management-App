# Proposed UI addendum to existing AGENTS.md
Merge only after owner review; do not overwrite existing instructions.
- Read management PRD v3.0, design-system/MASTER.md and applicable spec/<feature>/spec.md, plan.md, tasks.md before implementing. Latest white-default/headerless premium design overrides older visual instructions and older Figma canvas. PRD governs behavior/data/security.
- Match corresponding screen from screens/light and screens/dark. Implement shared semantic token values, not copied pixels or hardcoded per-screen colors. No extra gradients, decorative cards, arbitrary colorful chips, new nav destinations, mascot or unrelated features.
- Preserve six bottom tabs; operational Home vs principal Summary. Management UI only; do not expand parent/teacher/student portal scope.
- No repeated school identity header on any screen; context only where materially needed. Keep server-side tenant authorization, all finance semantics and safe context switching.
- No posted receipt until server confirmation; exclude pending from posted totals. Never resend unsafely. No direct browser Supabase or credentials in client; no passwords in enrollment/import.
- Use reviewed feature scope and test responsive, keyboard/touch, light/dark, loading/error/empty/forbidden/pending/conflict states. Do not invent missing workflows.
