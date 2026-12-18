## Summary
<!-- What changed and why? Keep diffs small and focused. -->

## Important Tradeoffs & Risks
<!-- Explain key tradeoffs, fallback behavior, or anything reviewers should scrutinize. -->

## Verification Evidence
- [ ] `npx tsc --noEmit` passes
- [ ] `npm test` (Vitest unit, integration & security suites) passes
- [ ] `npm run build` succeeds
- [ ] Playwright E2E (`e2e/*.spec.ts`) passes for affected journeys

## Security & Production Checklist
- [ ] Auth / role / ownership checks enforced server-side (no IDOR)
- [ ] Inputs validated and bounded; SQL uses parameterized queries
- [ ] No secrets, tokens, or raw PII logged or committed
- [ ] Database changes are additive / backward-compatible (safe rolling deploy)
- [ ] Mobile viewport (360px / 375px) & keyboard navigation checked if UI changed
