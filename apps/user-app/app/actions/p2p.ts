"use server";

import { authOptions } from "@/lib/auth";
import { parseRupeesToPaise } from "@/lib/money";
import prisma, { Prisma } from "@repo/db/client";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type P2PTransferResult =
  | { ok: true; message: string; duplicate?: boolean }
  | { ok: false; message: string };

class TransferBusinessError extends Error {
  constructor(message: string) {
    super(message);
  }
}

export async function p2pTransfer(input: {
  recipientPhone: string;
  amountRupees: number | string;
  idempotencyKey: string;
}): Promise<P2PTransferResult> {
  const session = await getServerSession(authOptions);
  const fromUserId = Number(session?.user?.id);
  if (!fromUserId || !Number.isFinite(fromUserId)) {
    return { ok: false, message: "Please sign in first." };
  }

  const idempotencyKey = String(input.idempotencyKey ?? "").trim();
  if (!UUID_REGEX.test(idempotencyKey)) {
    return { ok: false, message: "Invalid transfer idempotency key." };
  }

  const phone = input.recipientPhone.trim();
  if (!/^\d{10}$/.test(phone)) {
    return { ok: false, message: "Enter a valid 10-digit phone number." };
  }

  const parsed = parseRupeesToPaise(input.amountRupees);
  if (!parsed.ok) {
    return { ok: false, message: parsed.message };
  }

  const recipient = await prisma.user.findUnique({
    where: { number: phone },
    select: { id: true, name: true },
  });

  if (!recipient) {
    return {
      ok: false,
      message: "No Rampify user found with that phone number.",
    };
  }

  if (recipient.id === fromUserId) {
    return { ok: false, message: "You cannot transfer money to yourself." };
  }

  const amountPaise = parsed.paise;

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Idempotency fast-path: if this key was already committed, do not debit again.
      const prior = await tx.p2PTransfer.findUnique({
        where: { idempotencyKey },
        select: { fromUserId: true },
      });
      if (prior) {
        if (prior.fromUserId !== fromUserId) {
          throw new TransferBusinessError("Invalid transfer idempotency key.");
        }
        return { duplicate: true };
      }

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

      const [senderBalance, recipientBalance] = await Promise.all([
        tx.balance.findUnique({ where: { userId: fromUserId } }),
        tx.balance.findUnique({ where: { userId: recipient.id } }),
      ]);

      if (!senderBalance) {
        throw new TransferBusinessError("Sender wallet not found.");
      }
      if (!recipientBalance) {
        throw new TransferBusinessError("Recipient wallet not found.");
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
          idempotencyKey,
          fromUserId,
          toUserId: recipient.id,
          amount: amountPaise,
        },
      });

      return { duplicate: false };
    });

    revalidatePath("/p2p");
    revalidatePath("/dashboard");
    revalidatePath("/transactions");

    return {
      ok: true,
      duplicate: result.duplicate,
      message: result.duplicate
        ? "Transfer already processed."
        : `Sent ₹${parsed.rupees.toLocaleString("en-IN")} to ${recipient.name}.`,
    };
  } catch (err) {
    if (err instanceof TransferBusinessError) {
      return { ok: false, message: err.message };
    }
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return {
        ok: true,
        duplicate: true,
        message: "Transfer already processed.",
      };
    }
    console.error("P2P transfer error:", err);
    return { ok: false, message: "Transfer failed. Please try again." };
  }
}
