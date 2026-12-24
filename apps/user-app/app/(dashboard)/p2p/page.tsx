import { SendMoneyForm } from "@/components/SendMoneyForm";
import { authOptions } from "@/lib/auth";
import { formatINR } from "@/lib/money";
import { getUserBalance } from "@/lib/wallet";
import prisma from "@repo/db/client";
import { Badge } from "@repo/ui/badge";
import { Card } from "@repo/ui/card";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function P2PPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/");

  const userId = Number(session.user.id);

  const [balance, transfers] = await Promise.all([
    getUserBalance(userId),
    prisma.p2PTransfer.findMany({
      where: {
        OR: [{ fromUserId: userId }, { toUserId: userId }],
      },
      orderBy: { timestamp: "desc" },
      take: 10,
      include: {
        fromUser: { select: { name: true, number: true } },
        toUser: { select: { name: true, number: true } },
      },
    }),
  ]);

  const available = balance.amount - balance.locked;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Send P2P
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Transfer wallet funds instantly to any Rampify user by phone number.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <SendMoneyForm currentUserPhone={session.user.number} />
        </div>

        <div className="space-y-6 lg:col-span-7">
          <Card title="Available to Send" subtitle="Spendable balance">
            <div className="font-mono text-3xl font-bold text-slate-900">
              {formatINR(available)}
            </div>
          </Card>

          <Card
            title="Recent P2P Transfers"
            subtitle="Money sent and received with other Rampify users"
          >
            {transfers.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">
                No P2P transfers yet. Send a test payment on the left!
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {transfers.map((tx) => {
                  const isSender = tx.fromUserId === userId;
                  const counterparty = isSender ? tx.toUser : tx.fromUser;
                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            isSender
                              ? "bg-slate-100 text-slate-700"
                              : "bg-emerald-50 text-emerald-600"
                          }`}
                        >
                          {isSender ? (
                            <ArrowUpRight className="h-4 w-4" />
                          ) : (
                            <ArrowDownLeft className="h-4 w-4" />
                          )}
                        </div>
                        <div>
                          <div className="text-sm font-medium text-slate-900">
                            {isSender
                              ? `Sent to ${counterparty.name}`
                              : `Received from ${counterparty.name}`}
                          </div>
                          <div className="text-xs text-slate-500">
                            +91 {counterparty.number} ·{" "}
                            {tx.timestamp.toLocaleDateString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <div
                          className={`font-mono text-sm font-semibold ${
                            isSender ? "text-slate-900" : "text-emerald-600"
                          }`}
                        >
                          {isSender ? "-" : "+"}
                          {formatINR(tx.amount)}
                        </div>
                        <Badge tone={isSender ? "neutral" : "success"}>
                          {isSender ? "Sent" : "Received"}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
