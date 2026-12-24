import { AddMoneyForm } from "@/components/AddMoneyForm";
import { authOptions } from "@/lib/auth";
import { getBankBaseUrl } from "@/lib/env";
import { formatINR } from "@/lib/money";
import { getUserBalance } from "@/lib/wallet";
import prisma from "@repo/db/client";
import { Badge } from "@repo/ui/badge";
import { Card } from "@repo/ui/card";
import { Landmark } from "lucide-react";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function TransferPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/");

  const userId = Number(session.user.id);
  const bankBaseUrl = getBankBaseUrl();

  const [balance, onRamps] = await Promise.all([
    getUserBalance(userId),
    prisma.onRampTransaction.findMany({
      where: { userId },
      orderBy: { startTime: "desc" },
      take: 10,
    }),
  ]);

  const hasProcessing = onRamps.some((txn) => txn.status === "Processing");
  const tokenStatuses = Object.fromEntries(
    onRamps.map((txn) => [txn.token, txn.status])
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Add Money
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Start a deposit here, then approve it in the standalone Bank Portal
          tab. Rampify waits for the bank&apos;s webhook callback.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <AddMoneyForm
            bankBaseUrl={bankBaseUrl}
            hasProcessing={hasProcessing}
            tokenStatuses={tokenStatuses}
          />
        </div>

        <div className="space-y-6 lg:col-span-7">
          <Card title="Wallet Balance" subtitle="Real-time PostgreSQL balance">
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-xl bg-slate-50 p-4">
                <div className="text-xs font-medium text-slate-500">
                  Available
                </div>
                <div className="mt-1 font-mono text-2xl font-bold text-slate-900">
                  {formatINR(balance.amount - balance.locked)}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <div className="text-xs font-medium text-slate-500">Locked</div>
                <div className="mt-1 font-mono text-2xl font-bold text-slate-900">
                  {formatINR(balance.locked)}
                </div>
              </div>
            </div>
          </Card>

          <Card
            title="Bank Deposit History"
            subtitle="Recent on-ramp requests and webhook statuses"
          >
            {onRamps.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">
                No bank deposits yet. Start one on the left!
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {onRamps.map((txn) => {
                  const bankHref = bankBaseUrl
                    ? `${bankBaseUrl}/?${new URLSearchParams({
                        token: txn.token,
                        provider: txn.provider,
                        amount: String(txn.amount),
                      }).toString()}`
                    : null;

                  return (
                    <div
                      key={txn.id}
                      className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                          <Landmark className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="text-sm font-medium text-slate-900">
                            {txn.provider}
                          </div>
                          <div className="text-xs text-slate-500">
                            {txn.startTime.toLocaleDateString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}{" "}
                            ·{" "}
                            <span className="font-mono">
                              {txn.token.slice(0, 8)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        {txn.status === "Processing" && bankHref ? (
                          <a
                            href={bankHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-semibold text-indigo-600 hover:underline"
                          >
                            Open Bank →
                          </a>
                        ) : null}
                        <div className="text-right">
                          <div className="font-mono text-sm font-semibold text-slate-900">
                            +{formatINR(txn.amount)}
                          </div>
                          <Badge
                            tone={
                              txn.status === "Success"
                                ? "success"
                                : txn.status === "Failure"
                                  ? "danger"
                                  : "warning"
                            }
                          >
                            {txn.status}
                          </Badge>
                        </div>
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
