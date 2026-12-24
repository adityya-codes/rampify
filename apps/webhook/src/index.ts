import db from "@repo/db/client";
import "dotenv/config";
import express from "express";
import { z } from "zod";

const app = express();
app.use(express.json());

const webhookPayloadSchema = z.object({
  token: z.string().min(1),
  status: z.enum(["Success", "Failure"]),
});

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "rampify-webhook" });
});

app.post("/hdfcWebhook", async (req, res) => {
  // 1. Authenticate the bank using our shared webhook secret header.
  const expectedSecret = process.env.WEBHOOK_SECRET;
  const providedSecret = req.header("x-webhook-secret");

  if (!expectedSecret || providedSecret !== expectedSecret) {
    res.status(401).json({ message: "Unauthorized webhook caller" });
    return;
  }

  // 2. Validate incoming JSON shape.
  const parsed = webhookPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: "Invalid webhook payload",
      errors: parsed.error.flatten(),
    });
    return;
  }

  const { token, status } = parsed.data;

  try {
    const outcome = await db.$transaction(async (tx) => {
      // Look up the authoritative transaction stored by Rampify earlier.
      const existing = await tx.onRampTransaction.findUnique({
        where: { token },
      });

      if (!existing) {
        return { kind: "NOT_FOUND" as const };
      }

      // Atomic idempotency guard: only flip status if it is STILL "Processing".
      // If two identical webhooks race at the exact same millisecond, only one gets count === 1.
      const updated = await tx.onRampTransaction.updateMany({
        where: {
          token,
          status: "Processing",
        },
        data: { status },
      });

      if (updated.count === 0) {
        return { kind: "ALREADY_PROCESSED" as const, status: existing.status };
      }

      // Only credit the wallet if the bank confirmed Success.
      // Notice we credit existing.amount from our DB, never trusting a client-sent amount.
      if (status === "Success") {
        await tx.balance.update({
          where: { userId: existing.userId },
          data: {
            amount: { increment: existing.amount },
          },
        });
      }

      return { kind: "CAPTURED" as const, status };
    });

    if (outcome.kind === "NOT_FOUND") {
      res.status(404).json({ message: "Transaction token not found" });
      return;
    }

    if (outcome.kind === "ALREADY_PROCESSED") {
      res.status(200).json({
        message: "Already processed (idempotent no-op)",
        status: outcome.status,
      });
      return;
    }

    res.status(200).json({
      message: "Captured",
      status: outcome.status,
    });
  } catch (err) {
    console.error("Webhook processing error:", err);
    res.status(500).json({ message: "Error while processing webhook" });
  }
});

const port = Number(process.env.PORT ?? 3003);
app.listen(port, () => {
  console.log(`Webhook server listening on http://localhost:${port}`);
});
