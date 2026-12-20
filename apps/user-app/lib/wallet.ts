import prisma from "@repo/db/client";

export type WalletBalance = {
  amount: number;
  locked: number;
};

export type ActivityItem = {
  id: string;
  kind: "ONRAMP" | "P2P_SENT" | "P2P_RECEIVED";
  title: string;
  subtitle: string;
  amount: number; // positive = inflow, negative = outflow
  status: "Success" | "Processing" | "Failure";
  timestamp: Date;
};

export async function getUserBalance(userId: number): Promise<WalletBalance> {
  const balance = await prisma.balance.findUnique({
    where: { userId },
    select: { amount: true, locked: true },
  });

  return {
    amount: balance?.amount ?? 0,
    locked: balance?.locked ?? 0,
  };
}

export async function getUnifiedActivity(
  userId: number,
  limit = 15
): Promise<ActivityItem[]> {
  const [onRamps, p2pTransfers] = await Promise.all([
    prisma.onRampTransaction.findMany({
      where: { userId },
      orderBy: { startTime: "desc" },
      take: limit,
    }),
    prisma.p2PTransfer.findMany({
      where: {
        OR: [{ fromUserId: userId }, { toUserId: userId }],
      },
      orderBy: { timestamp: "desc" },
      take: limit,
      include: {
        fromUser: { select: { name: true, number: true } },
        toUser: { select: { name: true, number: true } },
      },
    }),
  ]);

  const mappedOnRamps: ActivityItem[] = onRamps.map((tx) => ({
    id: `onramp-${tx.id}`,
    kind: "ONRAMP",
    title: `Deposit via ${tx.provider}`,
    subtitle: `Ref: ${tx.token.slice(0, 12)}...`,
    amount: tx.amount,
    status: tx.status,
    timestamp: tx.startTime,
  }));

  const mappedP2P: ActivityItem[] = p2pTransfers.map((tx) => {
    const isSender = tx.fromUserId === userId;
    const counterparty = isSender ? tx.toUser : tx.fromUser;
    return {
      id: `p2p-${tx.id}`,
      kind: isSender ? "P2P_SENT" : "P2P_RECEIVED",
      title: isSender
        ? `Sent to ${counterparty.name}`
        : `Received from ${counterparty.name}`,
      subtitle: `+91 ${counterparty.number}`,
      amount: isSender ? -tx.amount : tx.amount,
      status: "Success",
      timestamp: tx.timestamp,
    };
  });

  return [...mappedOnRamps, ...mappedP2P]
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
    .slice(0, limit);
}
