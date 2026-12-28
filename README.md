# School Management Admin

The Next.js baseline includes the six management tabs, English and Urdu routing, a same-origin health endpoint and PWA manifest assets. Authentication, school workflows, database migrations and service worker registration are covered by the [feature specifications](spec/README.md).

## Run locally

Use Node.js 22 and npm. The baseline runs without database credentials.

```shell
npm ci
npm run dev
```

Open `http://localhost:3000` for the English shell or `http://localhost:3000/ur` for Urdu.

## Check the baseline

```shell
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

On Windows PowerShell where script execution is disabled, use `npm.cmd` and `npx.cmd`. Playwright starts the production build on loopback port 3100.

## Implement a feature

Use the [feature index](spec/README.md) to find PRD requirements and dependencies. Read the feature's `spec.md` and `plan.md`, then follow `tasks.md` in order. Build the relevant tests first, use synthetic fixtures, and verify the feature before enabling access. Visual references are in the [design handoff](design/README.md).
