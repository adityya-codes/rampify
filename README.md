# Rampify

A full-stack digital wallet and payments monorepo built with **Turborepo**, **Next.js App Router**, **PostgreSQL + Prisma**, and **Express**. Supports phone-based authentication, decoupled simulated bank on-ramps via signed webhooks, atomic P2P wallet transfers, and a unified transaction ledger.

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
                                                                   PostgreSQL (:5434)
```

### Apps & Packages

- **`apps/user-app`** — Next.js 16 (App Router), Tailwind CSS v4, NextAuth (Credentials + JWT), Server Actions, and Edge `middleware.ts`.
- **`apps/webhook`** — Standalone Express service (`:3003`) that authenticates `x-webhook-secret`, validates payloads with Zod, and idempotently credits wallet balances inside a database transaction.
- **`apps/bank-mock`** — Decoupled external Bank NetBanking simulator (`:3004`) with zero direct database access; communicates with Rampify solely via HTTP webhook callbacks.
- **`packages/db`** — Shared Prisma schema, PostgreSQL singleton client, migrations, and seed script.
- **`packages/ui`** — Shared, controlled React UI primitives (`Button`, `Card`, `TextInput`, `Select`, `Badge`).

## Engineering Highlights

- **Exact Integer Accounting:** All monetary values (`Balance.amount`, `Balance.locked`, `OnRampTransaction.amount`, `P2PTransfer.amount`) are stored as integer **paise** (`100 = ₹1.00`) to eliminate IEEE-754 floating-point rounding bugs.
- **Idempotent Bank Webhooks:** Uses an atomic conditional update (`updateMany` where `token` matches and `status === "Processing"`) inside `prisma.$transaction`, guaranteeing duplicate or concurrent webhook retries never double-credit a wallet.
- **Deadlock-Free P2P Concurrency:** P2P transfers wrap balance checks, debits, credits, and ledger writes in `prisma.$transaction` using pessimistic row locks (`SELECT id FROM "Balance" ... ORDER BY "userId" ASC FOR UPDATE`) to prevent race conditions and deadlocks.
- **Decoupled Services:** `user-app` does not hold `WEBHOOK_SECRET`, and `bank-mock` has no database dependency.

## Local Setup

### 1. Start PostgreSQL
```bash
docker compose up -d
```

### 2. Configure Environment Variables
Copy the example env files if needed (already pre-configured for local Docker Postgres):
```bash
cp apps/user-app/.env.example apps/user-app/.env
cp apps/webhook/.env.example apps/webhook/.env
cp apps/bank-mock/.env.example apps/bank-mock/.env
```
Ensure `packages/db/.env` contains:
```env
DATABASE_URL="postgresql://postgres:mysecretpassword@localhost:5434/rampify"
```

### 3. Install, Migrate & Seed
```bash
pnpm install
pnpm --filter @repo/db build
pnpm --filter @repo/db exec prisma migrate dev
pnpm --filter @repo/db db:seed
```

### 4. Run All Services
```bash
pnpm dev
```
- **Wallet App:** http://localhost:3000
- **Webhook Server:** http://localhost:3003/health
- **Mock Bank Portal:** http://localhost:3004 (opened automatically when adding money)

### Demo Accounts
| User | Phone | Password | Starting Balance |
| --- | --- | --- | --- |
| Alice | `9999999999` | `alice` | ₹200.00 |
| Bob | `9999999998` | `bob` | ₹50.00 |

## Scripts

```bash
pnpm check-types   # Typecheck all packages and apps
pnpm lint          # ESLint across workspace (--max-warnings 0)
pnpm build         # Production build via Turborepo
```
