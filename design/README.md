# School Admin — Premium UI/UX redesign v3
This succeeds the previous UI handoff. Apple-inspired direction: white surfaces, subtle neutral canvas, large titles, thin separators, restrained blue accent and minimal decoration. Optional dark mode under Settings; no repeated school identity header.

## Start here
- Open Design review.html locally. Select any of the 30 screen layouts and toggle Light/Dark. This is a visual gallery, not a running application.
- Premium mobile preview.png and Premium desktop preview.png show representative views.
- screens/light and screens/dark contain 60 SVG references (24 mobile and 6 desktop layouts in both themes). Import into Figma as editable vector artwork; text may be outlined by the import. The optional plugin produces native individual text and shape layers.
- design-system/MASTER.md, design-tokens.json, design-tokens.css, AGENTS.ui-addendum.md and spec/ contain the spec-driven implementation guidance. Review before merging into your existing repo. PRD v3.0 remains authoritative for behavior/security/data. The latest visual instructions override the older global-header requirement and older Figma appearance.

## Figma
The shared original file (https://www.figma.com/design/mlAFUEnxhyes0RM5LiJDCw) is still unchanged because the connected Figma Starter plan reached its MCP limit.
Option A: import selected SVGs into a duplicate of the old design or a separate design file.
Option B: duplicate the existing file. In Figma Desktop create a new development plugin with a no-UI template. Replace generated code.js with figma-plugin/code.js; keep Figma's own manifest. Run on the duplicate only. The plugin adds sections for Light and Dark on the existing Mobile and Desktop pages, and separate one-mode palette collections; it preserves the old frames. These are fixed-size editable screen layers, not a fully componentized auto-layout library or wired Figma prototype. The plugin is syntax-checked, not tested within Figma. If it stops, inspect/discard the duplicate rather than forcing repeated runs.
No installation of third-party packages from the supplied reference README is necessary.

## Coverage
24 mobile: students home/empty/add/detail; fee collection/pending/posted/conflict; history; classes/timetable/tests/attendance; results/upload; notices/create; Summary/fee overview; import/review; class analytics; Sync Center; Settings.
6 desktop: Students, Student detail, Fee counter, Summary, Attendance, Settings.
Additional PRD modules require their own design decisions and feature specs. All data synthetic; no new teacher/parent screens or financial changes.

## Implementation
Use these designs as visual reference, not absolute position code. Keep server-scoped school/campus, inline transaction context and correct posted/pending/conflict semantics. Light and Dark share one layout and business logic. Actual app must support responsive layouts, accessible targets, all required feature and interaction states.
