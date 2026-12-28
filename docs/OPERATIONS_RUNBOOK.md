# RoleLoop Operations & Production Readiness Runbook

This runbook documents RoleLoop's backup/restore, rollback, monitoring, migration, and CI promotion procedures.

## 1. Monitoring & Alerts
- **Health endpoint:** `GET /api/health` returns `200` when healthy (`postgresReachable: true` or local JSON mode) and `503` if Postgres is unreachable.
- **Free alerting setup (5 min):** Configure UptimeRobot or Better Stack (free tier) to poll `https://www.roleloop.in/api/health` every 5 minutes and notify the owner email on two consecutive failures (`503`/timeout).
- **SLO targets:**
  - Availability: `99.5%+` during college lab/exam hours.
  - API latency: `p95 < 500ms` (auth/workspace read endpoints), `p95 < 1500ms` (AI/execute).
  - Error rate: `< 1%` unexpected `5xx` responses over 15 minutes.

## 2. Structured Request Logging & Tracing
- Middleware attaches `X-Request-Id` to every response and propagates it downstream.
- Server logs emit single-line JSON via `src/lib/logger.ts` (`logStructuredEvent`) with automatic redaction of `password`, `secret`, `token`, `cookie`, `otp`, `authorization`, `signature`, and `razorpay` keys.
- **Debugging a failed user request:** Ask the user for the `requestId` returned in the error JSON or `X-Request-Id` response header, then filter Cloudflare Workers Observability logs by that ID.

## 3. Backup & Isolated Restore Rehearsal
- **Automated host backups:** Enable daily encrypted backups + point-in-time recovery (PITR) on the managed Postgres provider (Neon / Supabase). Target **RPO: 24h** (or PITR), **RTO: 30 min**.
- **Manual encrypted backup:**
  ```bash
  BACKUP_ENCRYPTION_KEY="your-32-char-passphrase" bash scripts/backup-db.sh
  ```
- **Quarterly restore rehearsal (never restore directly over production):**
  1. Create a temporary isolated database (`TEST_DATABASE_URL`).
  2. Decrypt and restore:
     ```bash
     openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_ENCRYPTION_KEY -in backups/roleloop-<stamp>.sql.gz.enc \
       | gunzip -c \
       | psql "$TEST_DATABASE_URL"
     ```
  3. Verify row counts on `sf_users`, `sf_institutions`, `sf_processed_payments`, and `sf_schema_migrations`.
  4. Verify a sample student login and `/api/health` return `200`, then drop the temporary DB.

## 4. Safe Database Migrations
- All schema changes in `src/repositories/pg-adapter.ts` (`VERSIONED_SCHEMA_MIGRATIONS`) are **expand-only** (additive tables, nullable columns, `IF NOT EXISTS` indexes) and recorded in `sf_schema_migrations` inside a transaction (`BEGIN`/`COMMIT`/`ROLLBACK`).
- Never drop or rename active columns in the same release that removes their code usage (use expand → deploy → contract across two releases).

## 5. Rollback Strategy
- **Application rollback (1-click, < 60s):** In Cloudflare Dashboard → Workers & Pages → `roleloop` → **Deployments** → select the previous healthy version → **Rollback** (or run `npx wrangler rollback`).
- **Because migrations are additive**, rolling back application code never requires destructively reverting database tables.
- **Post-rollback verification:** Check `/api/health`, login/logout, `/learn`, and `/api/webhooks/razorpay` logs.

## 6. Deployment Pipeline & Branch Protection
- `.github/workflows/deploy-cloudflare.yml` auto-deploys `main` to Cloudflare Workers via OpenNext + Wrangler (`CLOUDFLARE_API_TOKEN` secret).
- `.github/workflows/ci.yml` runs on every push/PR: secret scan → dependency audit report → `tsc --noEmit` → `vitest run` → `next build` → Playwright E2E.
- **Recommended GitHub setting:** *Settings → Branches → Branch protection rules → `main`* → enable **Require status checks to pass before merging** and select `verify`.

## 7. Performance Testing (p95 Normal vs Peak)
Run against a staging or local production server before major college drives:
```bash
node scripts/load-test.mjs --url http://localhost:3122/api/health --normal 10 --peak 50 --duration 10
```
