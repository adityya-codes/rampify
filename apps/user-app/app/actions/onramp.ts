"use server";

import { authOptions } from "@/lib/auth";
import { toPaise } from "@/lib/money";
import prisma from "@repo/db/client";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import crypto from "node:crypto";

const SUPPORTED_BANKS = ["HDFC Bank", "Axis Bank", "ICICI Bank"] as const;
const MIN_RUPEES = 1;
const MAX_RUPEES = 100000;

export type CreateOnRampResult =
  | { ok: true; token: string }
  | { ok: false; message: string };

export async function createOnRampTransaction(input: {
  provider: string;
  amountRupees: number;
}): Promise<CreateOnRampResult> {
  const session = await getServerSession(authOptions);
  const userId = Number(session?.user?.id);
  if (!userId || !Number.isFinite(userId)) {
    return { ok: false, message: "Please sign in first." };
  }

  if (
    !SUPPORTED_BANKS.includes(
      input.provider as (typeof SUPPORTED_BANKS)[number]
    )
  ) {
    return { ok: false, message: "Unsupported bank selected." };
  }

  const amount = Number(input.amountRupees);
  if (!Number.isFinite(amount) || amount < MIN_RUPEES || amount > MAX_RUPEES) {
    return {
      ok: false,
      message: `Enter an amount between ₹${MIN_RUPEES} and ₹${MAX_RUPEES.toLocaleString("en-IN")}.`,
    };
  }

  const token = crypto.randomUUID();

  await prisma.onRampTransaction.create({
    data: {
      userId,
      provider: input.provider,
      amount: toPaise(amount),
      status: "Processing",
      token,
    },
  });

  revalidatePath("/transfer");
  revalidatePath("/dashboard");

  return { ok: true, token };
}

export type BankDecisionResult =
  | { ok: true; status: "Success" | "Failure" }
  | { ok: false; message: string };

/**
 * Simulates the external bank's backend calling Rampify's Express webhook server.
 * Runs as a Server Action so WEBHOOK_SECRET stays strictly on the server.
 */
export async function simulateBankDecision(input: {
  token: string;
  decision: "Success" | "Failure";
}): Promise<BankDecisionResult> {
  const session = await getServerSession(authOptions);
  const userId = Number(session?.user?.id);
  if (!userId || !Number.isFinite(userId)) {
    return { ok: false, message: "Please sign in first." };
  }

  const txn = await prisma.onRampTransaction.findUnique({
    where: { token: input.token },
    select: { userId: true, status: true },
  });

  if (!txn || txn.userId !== userId) {
    return { ok: false, message: "Transaction not found." };
  }

  const webhookUrl =
    process.env.WEBHOOK_URL ?? "http://localhost:3003/hdfcWebhook";
  const webhookSecret = process.env.WEBHOOK_SECRET;

  if (!webhookSecret) {
    return { ok: false, message: "WEBHOOK_SECRET is not configured." };
  }

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-webhook-secret": webhookSecret,
      },
      body: JSON.stringify({
        token: input.token,
        status: input.decision,
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        message?: string;
      } | null;
      return {
        ok: false,
        message: body?.message ?? `Webhook error (${response.status}).`,
      };
    }

    revalidatePath("/transfer");
    revalidatePath("/dashboard");
    revalidatePath("/transactions");

    return { ok: true, status: input.decision };
  } catch {
    return {
      ok: false,
      message:
        "Could not reach the webhook server on port 3003. Run `pnpm dev` from root so both apps are running.",
    };
  }
}
