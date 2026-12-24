import db from "@repo/db/client";
import "dotenv/config";
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import crypto from "node:crypto";
import { z } from "zod";

const app: Express = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "16kb" }));

const webhookPayloadSchema = z.object({
  token: z.string().trim().min(1).max(128),
  status: z.enum(["Success", "Failure"]),
});

function sha256(value: string): Buffer {
  return crypto.createHash("sha256").update(value, "utf8").digest();
}

function isValidWebhookSecret(
  provided: string | undefined,
  expected: string
): boolean {
  if (!provided) return false;
  return crypto.timingSafeEqual(sha256(provided), sha256(expected));
}

app.get("/", (_req, res) => {
  res.json({
    ok: true,
    service: "rampify-webhook",
    endpoints: ["GET /health", "POST /hdfcWebhook"],
  });
});

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "rampify-webhook",
    configured: Boolean(process.env.WEBHOOK_SECRET && process.env.DATABASE_URL),
  });
});

app.post("/hdfcWebhook", async (req, res) => {
  // 1. Verify server configuration and authenticate the caller in constant time.
  const expectedSecret = process.env.WEBHOOK_SECRET;
  if (!expectedSecret) {
    console.error("WEBHOOK_SECRET is not configured on webhook service");
    res.status(500).json({ message: "Webhook service is not configured" });
    return;
  }

  const providedSecret = req.header("x-webhook-secret");
  if (!isValidWebhookSecret(providedSecret, expectedSecret)) {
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
      // Atomic idempotency guard: only flip status if it is STILL "Processing".
      // If two identical webhooks race at the exact same millisecond, only one gets count === 1.
      const updated = await tx.onRampTransaction.updateMany({
        where: {
          token,
          status: "Processing",
        },
        data: { status },
      });

      // Re-read the committed row inside the transaction so status is never stale.
      const txn = await tx.onRampTransaction.findUnique({
        where: { token },
        select: { userId: true, amount: true, status: true },
      });

      if (!txn) {
        return { kind: "NOT_FOUND" as const };
      }

      if (updated.count === 0) {
        return { kind: "ALREADY_PROCESSED" as const, status: txn.status };
      }

      // Only credit the wallet if the bank confirmed Success.
      // Credit txn.amount from our DB, never trusting a client-sent amount.
      if (status === "Success") {
        await tx.balance.update({
          where: { userId: txn.userId },
          data: {
            amount: { increment: txn.amount },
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

// Return clean JSON for malformed JSON request bodies or oversized payloads.
app.use(
  (err: unknown, _req: Request, res: Response, _next: NextFunction): void => {
    void _next;
    const status =
      typeof err === "object" && err !== null && "status" in err
        ? Number((err as { status?: unknown }).status)
        : 500;
    if (status === 400) {
      res.status(400).json({ message: "Malformed JSON request body" });
      return;
    }
    if (status === 413) {
      res.status(413).json({ message: "Payload too large" });
      return;
    }
    console.error("Unhandled webhook error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
);

const port = Number(process.env.PORT ?? 3003);
if (!process.env.VERCEL) {
  app.listen(port, () => {
    console.log(`Webhook server listening on http://localhost:${port}`);
  });
}

export default app;
