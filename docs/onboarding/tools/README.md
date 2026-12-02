# Browser click-through scripts (manual regression check)

Two Node scripts drive the running prototype in headless Chrome over the DevTools protocol (no dependencies; Node 22+, Chrome at the default Windows path).

1. `npx vite --port 5199 --strictPort` (leave it running)
2. `node docs/onboarding/tools/clickthrough-config-checklist.mjs` (Add, duplicate block, details, fulfillment retry, personas, reports, question settings, cancel)
3. `node docs/onboarding/tools/clickthrough-happy-path.mjs` (approve, apply, manual tasks, Data Exchange verify, complete, close, read-only)

Each prints PASS/FAIL per step plus any console errors, using a fresh browser profile. Not part of `npm test`; not linted. Last run 2026-12-01: 15/15 and 6/6 passed, no console errors. The two scripts both start from a fresh seed, so run them in either order.
