# RoleLoop

Simulated software engineering workplace for B.Tech and degree students: visual lessons, 125 real-world sprint projects, 14-role training, coding arenas, AI workflow builder, live AI mock interviews, and verified recruiter portfolios.

## Stack
- **Framework:** Next.js 16 + React 19 + TypeScript + Tailwind CSS v4
- **Hosting:** Cloudflare Workers via `@opennextjs/cloudflare` + Wrangler (`wrangler.jsonc`, `cloudflare-worker.ts`)
- **Database:** Neon PostgreSQL (`DATABASE_URL` / optional `HYPERDRIVE` binding; local encrypted JSON fallback for dev/tests)
- **Email / Storage / Payments:** Resend, Cloudflare R2, Razorpay

## Local Development
```bash
npm install
npm run dev
```

## Verification
```bash
npm run lint        # tsc --noEmit
npm test            # vitest run
npm run build       # next build --webpack
```

## Deployment
Pushes to `main` automatically run `.github/workflows/deploy-cloudflare.yml` using the `CLOUDFLARE_API_TOKEN` GitHub Actions secret. See [docs/OPERATIONS_RUNBOOK.md](docs/OPERATIONS_RUNBOOK.md) for monitoring, backups, and rollback steps.
