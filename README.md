# Rampify

A production-structured digital wallet and payments monorepo built with **Turborepo**, **Next.js 16 (App Router)**, **PostgreSQL + Prisma**, and **Express**. Supports phone-based authentication, decoupled simulated bank on-ramps via signed, idempotent webhooks, deadlock-free & idempotent P2P wallet transfers, and a unified transaction ledger.

## Architecture

```text
apps/user-app (:3000)   ──(1) Creates Processing txn + token──► Opens Bank Portal tab
                                                                      │
apps/bank-mock (:3004)  ◄─────────────────────────────────────────────┘
        │
        └──(2) POST /hdfcWebhook (x-webhook-secret + token + status)──► apps/webhook (:3003)
                                                                              │
                                                                 (3) Atomic $transaction
                                                                              ▼
                                                                   PostgreSQL (Neon / Docker)
```

### Apps & Packages

- **`apps/user-app`** — Next.js 16 (App Router, `proxy.ts`), Tailwind CSS v4, NextAuth v4 (Credentials + JWT), and Server Actions. Does **not** hold `WEBHOOK_SECRET`.
- **`apps/webhook`** — Standalone Express service (`dist/index.js`, CommonJS) with constant-time secret verification (`crypto.timingSafeEqual`), `16kb` payload limit, Zod validation, and atomic idempotent balance crediting.
- **`apps/bank-mock`** — Decoupled external Bank NetBanking simulator (`dist/index.js`, CommonJS) with zero database access, XSS escaping, and `8s` outbound webhook timeouts.
- **`packages/db`** — Shared Prisma schema, unconditional `globalThis` singleton client (compiled to CommonJS `dist/` + `rhel-openssl-3.0.x` binary), additive migrations with SQL `CHECK` constraints and composite indexes, and seed script.
- **`packages/ui`** — Shared, controlled React UI primitives (`Button`, `Card`, `TextInput`, `Select`, `Badge`).

## Engineering Highlights

- **Exact Integer Accounting:** All monetary values are stored as integer **paise** (`100 = ₹1.00`). `parseRupeesToPaise()` strictly rejects negative numbers, scientific notation, and `> 2` decimal places instead of silently rounding.
- **Database-Level Financial Invariants:** PostgreSQL `CHECK` constraints enforce `Balance.amount >= 0`, `Balance.locked >= 0`, `Balance.locked <= amount`, positive transaction amounts, and `fromUserId <> toUserId`.
- **Idempotent Bank Webhooks:** Atomic conditional update (`updateMany` where `token` matches AND `status === "Processing"`) inside `prisma.$transaction`, followed by a post-update read so concurrent retries always receive the true final status without double-crediting.
- **Deadlock-Free, Idempotent P2P:** Client-generated UUID `idempotencyKey` (`@unique` in DB) prevents duplicate sends on network retries. Pessimistic row locks (`SELECT id FROM "Balance" ... ORDER BY "userId" ASC FOR UPDATE`) serialize concurrent spends and prevent deadlocks.
- **Fail-Fast Production Env Handling:** No silent `localhost` fallbacks in production for `NEXT_PUBLIC_BANK_URL` or `WEBHOOK_URL`.

## Local Setup

### 1. Start PostgreSQL
```bash
docker compose up -d
```

### 2. Configure Environment Variables
Copy the example env files:
```bash
cp apps/user-app/.env.example apps/user-app/.env
cp apps/webhook/.env.example apps/webhook/.env
cp apps/bank-mock/.env.example apps/bank-mock/.env
```
Ensure `packages/db/.env` points to your target database (local Docker Postgres: `postgresql://postgres:mysecretpassword@localhost:5434/rampify`).

### 3. Install, Migrate & Seed
```bash
pnpm install
pnpm --filter @repo/db build
pnpm --filter @repo/db exec prisma migrate deploy
pnpm --filter @repo/db db:seed
```

### 4. Run All Services
```bash
pnpm dev
```
- **Wallet App:** http://localhost:3000
- **Webhook Server:** http://localhost:3003/health
- **Mock Bank Portal:** http://localhost:3004 (opened automatically from **Add Money**)

### Demo Accounts
| User | Phone | Password | Starting Balance |
| --- | --- | --- | --- |
| Alice | `9999999999` | `alice` | ₹200.00 |
| Bob | `9999999998` | `bob` | ₹50.00 |

## Verification

```bash
pnpm check-types       # TypeScript across all 5 packages
pnpm lint              # ESLint (--max-warnings 0) across all 4 linted packages
pnpm build             # Full production builds (CommonJS + Next.js 16)
```

## Production Deployment (3 Separate Vercel Projects)

Each app has its own `vercel.json` with a CWD-safe `buildCommand`. Create **3 Vercel projects** from this same GitHub repo in the order below, and configure **both** settings in each project's Vercel Project Settings:

1. Set **Root Directory** to that app's folder (Vercel only reads that folder's `vercel.json` when it is the Root Directory; leaving it unset builds from the repo root and fails Express entrypoint detection).
2. Enable **"Include source files outside of the Root Directory in the Build Step"** so the pnpm workspace and shared `packages/*` are available during the build.

| Project | Root Directory | Framework Preset |
| --- | --- | --- |
| `apps/webhook` | `apps/webhook` | Express |
| `apps/bank-mock` | `apps/bank-mock` | Express |
| `apps/user-app` | `apps/user-app` | Next.js |

Leave the Vercel Build Command / Install Command / Output Directory overrides empty so each app's `vercel.json` applies. After changing Root Directory on an existing project, trigger a new deployment.

### 0. Cloud PostgreSQL (Neon / Supabase)
Run once against your cloud `DATABASE_URL` before deploying:
```bash
DATABASE_URL="<cloud-url>" pnpm --filter @repo/db exec prisma migrate deploy
DATABASE_URL="<cloud-url>" pnpm --filter @repo/db db:seed
```

### 1. Project 1 — `apps/webhook`
| Env Var | Value |
| --- | --- |
| `DATABASE_URL` | Cloud Postgres URL |
| `WEBHOOK_SECRET` | Random secret (`openssl rand -hex 24`) |

Verify: `https://<webhook-domain>.vercel.app/health` returns `{"ok":true,"service":"rampify-webhook","configured":true}`.

### 2. Project 2 — `apps/bank-mock`
| Env Var | Value |
| --- | --- |
| `WEBHOOK_URL` | `https://<webhook-domain>.vercel.app/hdfcWebhook` |
| `WEBHOOK_SECRET` | **Exact same** secret as Project 1 |

Verify: `https://<bank-domain>.vercel.app/health` returns `{"ok":true,"service":"rampify-bank-mock","configured":true}`.

### 3. Project 3 — `apps/user-app`
| Env Var | Value |
| --- | --- |
| `DATABASE_URL` | Cloud Postgres URL |
| `NEXTAUTH_SECRET` | Random secret (`openssl rand -hex 24`) |
| `NEXT_PUBLIC_BANK_URL` | `https://<bank-domain>.vercel.app` (no trailing `/`) |

> **Do NOT add `NEXTAUTH_URL` on Vercel** (and do not leave it empty). NextAuth v4 automatically falls back to Vercel's injected `VERCEL_URL` on production and preview deployments. Only set `NEXTAUTH_URL` if you later attach a custom domain.
