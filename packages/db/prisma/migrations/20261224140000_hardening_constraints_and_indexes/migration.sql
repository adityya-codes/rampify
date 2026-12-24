-- Add timestamps to User and Balance (safe default for existing rows).
ALTER TABLE "User"
  ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "Balance"
  ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Add unique idempotencyKey to P2PTransfer (backfill any existing rows safely).
ALTER TABLE "P2PTransfer"
  ADD COLUMN "idempotencyKey" TEXT;

UPDATE "P2PTransfer"
SET "idempotencyKey" = gen_random_uuid()::text
WHERE "idempotencyKey" IS NULL;

ALTER TABLE "P2PTransfer"
  ALTER COLUMN "idempotencyKey" SET NOT NULL;

CREATE UNIQUE INDEX "P2PTransfer_idempotencyKey_key" ON "P2PTransfer"("idempotencyKey");

-- Performance indexes for ledger queries.
CREATE INDEX "OnRampTransaction_userId_startTime_idx" ON "OnRampTransaction"("userId", "startTime" DESC);
CREATE INDEX "P2PTransfer_fromUserId_timestamp_idx" ON "P2PTransfer"("fromUserId", "timestamp" DESC);
CREATE INDEX "P2PTransfer_toUserId_timestamp_idx" ON "P2PTransfer"("toUserId", "timestamp" DESC);

-- Database-level financial invariants.
ALTER TABLE "Balance"
  ADD CONSTRAINT "Balance_amount_non_negative" CHECK ("amount" >= 0),
  ADD CONSTRAINT "Balance_locked_non_negative" CHECK ("locked" >= 0),
  ADD CONSTRAINT "Balance_locked_lte_amount" CHECK ("locked" <= "amount");

ALTER TABLE "OnRampTransaction"
  ADD CONSTRAINT "OnRampTransaction_amount_positive" CHECK ("amount" > 0);

ALTER TABLE "P2PTransfer"
  ADD CONSTRAINT "P2PTransfer_amount_positive" CHECK ("amount" > 0),
  ADD CONSTRAINT "P2PTransfer_no_self_transfer" CHECK ("fromUserId" <> "toUserId");
