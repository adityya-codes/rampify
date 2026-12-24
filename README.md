# Rampify

Rampify is a digital wallet built as a Turborepo. It has a Next.js wallet app, a standalone mock bank, an Express webhook service, and shared Prisma/UI packages.

![Rampify architecture](docs/architecture.png)

## Project structure

- `apps/user-app` - Next.js 16 app with NextAuth, Tailwind and server actions. Handles login, deposits, P2P transfers and transaction history.
- `apps/webhook` - Express service that accepts bank callbacks and updates deposits.
- `apps/bank-mock` - Mock NetBanking portal for deposits. It has no database access.
- `packages/db` - Prisma schema, migrations, seed script and Prisma client.
- `packages/ui` - Shared React components.

## How it works

Adding money starts in `user-app`, which creates an `OnRampTransaction` in `Processing` state and opens `bank-mock` with its token. Approving or declining in the bank portal sends a `POST /hdfcWebhook` request to the webhook service. The webhook verifies `x-webhook-secret`, updates the transaction, and credits the balance on success. Duplicate callbacks are ignored.

P2P transfers use a client-generated idempotency key and lock both balance rows inside a Prisma transaction. Amounts are stored as integer paise (100 = ₹1.00).

## Local setup

You'll need Node 22+, pnpm and Docker.

Start Postgres:

```bash
docker compose up -d
```

Copy the example env files:

```bash
cp apps/user-app/.env.example apps/user-app/.env
cp apps/webhook/.env.example apps/webhook/.env
cp apps/bank-mock/.env.example apps/bank-mock/.env
```

For local Docker, put this in `packages/db/.env`:

```env
DATABASE_URL="postgresql://postgres:mysecretpassword@localhost:5434/rampify"
```

Install dependencies, generate the Prisma client, run migrations and seed the database:

```bash
pnpm install
pnpm --filter @repo/db build
pnpm --filter @repo/db exec prisma migrate deploy
pnpm --filter @repo/db db:seed
```

Start everything:

```bash
pnpm dev
```

- Wallet: http://localhost:3000
- Webhook health: http://localhost:3003/health
- Mock bank: http://localhost:3004 (opened from Add Money)

### Demo accounts

| Name | Phone | Password | Balance |
| --- | --- | --- | --- |
| Alice | `9999999999` | `alice` | ₹200.00 |
| Bob | `9999999998` | `bob` | ₹50.00 |

## Scripts

```bash
pnpm dev          # run all apps
pnpm build        # production builds
pnpm lint         # eslint
pnpm check-types  # typescript checks
```

## Deployment

The three apps are deployed as separate Vercel projects. Set each project's Root Directory to its app folder (`apps/user-app`, `apps/webhook`, `apps/bank-mock`) and enable "Include source files outside of the Root Directory in the Build Step". Each app's `vercel.json` has its build command.

Use the variables from each `.env.example`. For `user-app`, set `NEXT_PUBLIC_BANK_URL` to the deployed bank-mock URL. Run `pnpm --filter @repo/db exec prisma migrate deploy` and `pnpm --filter @repo/db db:seed` against the cloud database before the first deploy.
