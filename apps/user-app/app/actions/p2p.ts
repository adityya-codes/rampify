"use server";

import { authOptions } from "@/lib/auth";
import { toPaise } from "@/lib/money";
import prisma from "@repo/db/client";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";

const MIN_RUPEES = 1;
const MAX_RUPEES = 100000;

export type P2PTransferResult =
  | { ok: true; message: string }
  | { ok: false; message: string };

class TransferBusinessError extends Error {
  constructor(message: string) {
    super(message);
  }
}

export async function p2pTransfer(input: {
  recipientPhone: string;
  amountRupees: number;
}): Promise<P2PTransferResult> {
  const session = await getServerSession(authOptions);
  const fromUserId = Number(session?.user?.id);
  if (!fromUserId || !Number.isFinite(fromUserId)) {
    return { ok: false, message: "Please sign in first." };
  }

  const phone = input.recipientPhone.trim();
  if (!/^\d{10}$/.test(phone)) {
    return { ok: false, message: "Enter a valid 10-digit phone number." };
  }

  const amount = Number(input.amountRupees);
  if (!Number.isFinite(amount) || amount < MIN_RUPEES || amount > MAX_RUPEES) {
    return {
      ok: false,
      message: `Enter an amount between ₹${MIN_RUPEES} and ₹${MAX_RUPEES.toLocaleString("en-IN")}.`,
    };
  }

  const recipient = await prisma.user.findUnique({
    where: { number: phone },
    select: { id: true, name: true },
  });

  if (!recipient) {
    return { ok: false, message: "No Rampify user found with that phone number." };
  }

  if (recipient.id === fromUserId) {
    return { ok: false, message: "You cannot transfer money to yourself." };
  }

  const amountPaise = toPaise(amount);

  try {
    await prisma.$transaction(async (tx) => {
      // Lock both Balance rows in ascending userId order to prevent deadlocks
      // and ensure concurrent transfers cannot double-spend the same funds.
      const [firstId, secondId] =
        fromUserId < recipient.id
          ? [fromUserId, recipient.id]
          : [recipient.id, fromUserId];

      await tx.$queryRaw`
        SELECT id FROM "Balance"
        WHERE "userId" IN (${firstId}, ${secondId})
        ORDER BY "userId" ASC
        FOR UPDATE
      `;

      const senderBalance = await tx.balance.findUnique({
        where: { userId: fromUserId },
      });

      if (!senderBalance) {
        throw new TransferBusinessError("Sender wallet not found.");
      }

      const available = senderBalance.amount - senderBalance.locked;
      if (available < amountPaise) {
        throw new TransferBusinessError("Insufficient available balance.");
      }

      await tx.balance.update({
        where: { userId: fromUserId },
        data: { amount: { decrement: amountPaise } },
      });

      await tx.balance.update({
        where: { userId: recipient.id },
        data: { amount: { increment: amountPaise } },
      });

      await tx.p2PTransfer.create({
        data: {
          fromUserId,
          toUserId: recipient.id,
          amount: amountPaise,
        },
      });
    });

    revalidatePath("/p2p");
    revalidatePath("/dashboard");
    revalidatePath("/transactions");

    return {
      ok: true,
      message: `Sent ₹${amount.toLocaleString("en-IN")} to ${recipient.name}.`,
    };
  } catch (err) {
    if (err instanceof TransferBusinessError) {
      return { ok: false, message: err.message };
    }
    console.error("P2P transfer error:", err);
    return { ok: false, message: "Transfer failed. Please try again." };
  }
}
