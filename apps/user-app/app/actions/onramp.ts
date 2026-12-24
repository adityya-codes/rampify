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
  | { ok: true; token: string; provider: string; amountPaise: number }
  | { ok: false; message: string };

/**
 * Step 1 of On-Ramp: create a "Processing" receipt with a secret token.
 * Rampify does NOT credit Balance or talk to the webhook here —
 * it simply hands the user off to the external Bank Portal in a new tab.
 */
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
  const amountPaise = toPaise(amount);

  await prisma.onRampTransaction.create({
    data: {
      userId,
      provider: input.provider,
      amount: amountPaise,
      status: "Processing",
      token,
    },
  });

  revalidatePath("/transfer");
  revalidatePath("/dashboard");

  return { ok: true, token, provider: input.provider, amountPaise };
}
