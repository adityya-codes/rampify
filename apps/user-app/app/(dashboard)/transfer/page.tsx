import { AddMoneyForm } from "@/components/AddMoneyForm";
import { authOptions } from "@/lib/auth";
import { formatINR } from "@/lib/money";
import { getUserBalance } from "@/lib/wallet";
import prisma from "@repo/db/client";
import { Badge } from "@repo/ui/badge";
import { Card } from "@repo/ui/card";
import { CheckCircle2, Landmark, XCircle } from "lucide-react";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function TransferPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/");

  const userId = Number(session.user.id);
  const params = await searchParams;

  const [balance, onRamps] = await Promise.all([
    getUserBalance(userId),
    prisma.onRampTransaction.findMany({
      where: { userId },
      orderBy: { startTime: "desc" },
      take: 10,
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Add Money
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Deposit funds into your wallet using the simulated bank webhook flow.
        </p>
      </div>

      {params.status === "success" ? (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          Bank webhook captured! Your wallet balance has been credited.
        </div>
      ) : null}

      {params.status === "failure" ? (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
          Bank reported payment failure. Your wallet balance was not changed.
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <AddMoneyForm />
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
                {onRamps.map((txn) => (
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
                      {txn.status === "Processing" ? (
                        <Link
                          href={`/mock-bank?token=${encodeURIComponent(txn.token)}`}
                          className="text-xs font-semibold text-indigo-600 hover:underline"
                        >
                          Pay now →
                        </Link>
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
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
