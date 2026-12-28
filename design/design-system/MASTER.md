# Premium School Admin design system — v3
Status: visual redesign for owner review. Replaces v2 styling. PRD v3.0 remains authoritative for business rules, data and security. The latest white-default and headerless instructions override the older PRD global-header wording and older Figma canvas.

## Visual direction
Apple-platform-inspired, not an Apple-branded clone. Aim for the calm clarity of iOS Settings and a well-built macOS productivity tool.
- White main surfaces, subtle neutral canvas, deep ink typography, one restrained blue action color. Green/amber/red are reserved for semantic states and text labels.
- Large left-aligned titles and short contextual subtitles. No recurring logo, academy name, Online badge, campus/year header, decorative gradients, blobs, illusory glass, emoji icons, thick shadows or oversized KPI grids.
- Grouped lists with thin separators, not a card for every record. Desktop: generous margins, aligned tables and contextual side panels; no compulsory sidebar.
- Native-looking segmented controls, consistent outline icons, one clearly visible primary action, ≥44px interaction targets. Avoid duplicate calls to action.
- Responsive 320–1440px. Preserve six bottom tabs Home, History, Class, Result, Notice, Summary. Use semantic HTML and Tailwind flex/grid, content wrapping, sticky bottom navigation and safe-area insets; do not copy absolute mockup positions.

## Foundations
Use design-tokens.json and design-tokens.css. System font stack: -apple-system, BlinkMacSystemFont, Inter, Segoe UI, sans-serif. References use Inter; do not bundle proprietary Apple fonts. Page titles 32px mobile / 37px desktop, 24–35px prominent figures, 15px body/row title, 12–13px supporting copy. Keep instructional text readable and wrap long localized labels; use full accessible tab names. 4px spacing grid, 20px mobile margins, 56px desktop margins, 13–16px group radius, 8–11px control radius. Prefer hairlines to shadows.
- Primary #0066CC with white label; dark primary #74B6FF with dark label.
- Normal text and semantic colors on white surface meet 4.5:1 contrast; implement visible 3:1 focus outlines and keyboard interaction. Provide selected, disabled, focus, hover, loading, error, empty, forbidden and offline states.
- Default white/light even when OS is dark. Dark selected explicitly in Settings → Appearance, persist preference on device through offline reopen; Light fallback if storage missing or unavailable. No sensitive theme storage or separate business logic.
- Show the authorized school/campus only during consequential review/payment/receipt/import/export workflows, not a persistent header. Pending work stays scoped to its original campus even if workspace switches.
