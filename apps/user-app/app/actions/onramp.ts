"use server";

import { authOptions } from "@/lib/auth";
import { parseRupeesToPaise } from "@/lib/money";
import prisma from "@repo/db/client";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import crypto from "node:crypto";

const SUPPORTED_BANKS = ["HDFC Bank", "Axis Bank", "ICICI Bank"] as const;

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
  amountRupees: number | string;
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

  const parsed = parseRupeesToPaise(input.amountRupees);
  if (!parsed.ok) {
    return { ok: false, message: parsed.message };
  }

  const token = crypto.randomUUID();

  await prisma.onRampTransaction.create({
    data: {
      userId,
      provider: input.provider,
      amount: parsed.paise,
      status: "Processing",
      token,
    },
  });

  revalidatePath("/transfer");
  revalidatePath("/dashboard");

  return {
    ok: true,
    token,
    provider: input.provider,
    amountPaise: parsed.paise,
  };
}
