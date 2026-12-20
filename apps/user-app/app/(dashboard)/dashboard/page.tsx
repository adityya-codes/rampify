import { authOptions } from "@/lib/auth";
import { formatINR } from "@/lib/money";
import { getUnifiedActivity, getUserBalance } from "@/lib/wallet";
import { Badge } from "@repo/ui/badge";
import { Button } from "@repo/ui/button";
import { Card } from "@repo/ui/card";
import { ArrowDownLeft, ArrowUpRight, Landmark, Send } from "lucide-react";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/");

  const userId = Number(session.user.id);
  const [balance, activity] = await Promise.all([
    getUserBalance(userId),
    getUnifiedActivity(userId, 6),
  ]);

  const available = balance.amount - balance.locked;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Welcome back, {session.user.name}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your wallet balance, bank top-ups, and instant P2P transfers.
        </p>
      </div>

      {/* Hero Wallet Card */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 p-6 text-white shadow-sm lg:col-span-7">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium tracking-wider text-slate-300 uppercase">
              Available Wallet Balance
            </span>
            <Badge tone="success">Active</Badge>
          </div>
          <div className="mt-4 font-mono text-4xl font-bold tracking-tight">
            {formatINR(available)}
          </div>
          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-white/10 pt-4 text-xs">
            <div>
              <div className="text-slate-400">Total Balance</div>
              <div className="mt-1 font-mono text-sm font-semibold">
                {formatINR(balance.amount)}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Locked / Reserved</div>
              <div className="mt-1 font-mono text-sm font-semibold">
                {formatINR(balance.locked)}
              </div>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/transfer">
              <Button variant="emerald">
                <Landmark className="h-4 w-4" />
                Add Money
              </Button>
            </Link>
            <Link href="/p2p">
              <Button variant="secondary">
                <Send className="h-4 w-4" />
                Send P2P
              </Button>
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5">
          <Card
            title="Account Details"
            subtitle="Your Rampify wallet profile"
            action={<Badge tone="success">Active</Badge>}
          >
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Holder</dt>
                <dd className="font-medium text-slate-900">
                  {session.user.name}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Phone</dt>
                <dd className="font-mono font-medium text-slate-900">
                  +91 {session.user.number}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">User ID</dt>
                <dd className="font-mono font-medium text-slate-900">
                  #{session.user.id}
                </dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>

      {/* Recent Activity */}
      <Card
        title="Recent Activity"
        subtitle="Latest bank deposits and P2P transfers"
        action={
          <Link
            href="/transactions"
            className="text-xs font-semibold text-slate-700 hover:text-slate-900"
          >
            View all →
          </Link>
        }
      >
        {activity.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            No transactions yet. Add money from a bank or send a P2P transfer.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {activity.map((item) => {
              const isCredit = item.amount > 0;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        isCredit
                          ? "bg-emerald-50 text-emerald-600"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {isCredit ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </div>
                    <div>
                      <div className="text-sm font-medium text-slate-900">
                        {item.title}
                      </div>
                      <div className="text-xs text-slate-500">
                        {item.subtitle} ·{" "}
                        {item.timestamp.toLocaleDateString("en-IN", {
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
                        isCredit ? "text-emerald-600" : "text-slate-900"
                      }`}
                    >
                      {isCredit ? "+" : "-"}
                      {formatINR(Math.abs(item.amount))}
                    </div>
                    <Badge
                      tone={
                        item.status === "Success"
                          ? "success"
                          : item.status === "Failure"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {item.status}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
