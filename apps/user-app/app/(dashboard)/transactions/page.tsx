import { TransactionsList } from "@/components/TransactionsList";
import { authOptions } from "@/lib/auth";
import { formatINR } from "@/lib/money";
import { getUnifiedActivity, getUserBalance } from "@/lib/wallet";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function TransactionsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/");

  const userId = Number(session.user.id);

  const [balance, items] = await Promise.all([
    getUserBalance(userId),
    getUnifiedActivity(userId, 50),
  ]);

  const totalDeposits = items
    .filter((i) => i.kind === "ONRAMP" && i.status === "Success")
    .reduce((sum, i) => sum + i.amount, 0);

  const totalSent = items
    .filter((i) => i.kind === "P2P_SENT")
    .reduce((sum, i) => sum + Math.abs(i.amount), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Transactions
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Complete audit trail of bank top-ups and P2P transfers.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500">
            Current Balance
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900">
            {formatINR(balance.amount - balance.locked)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500">
            Total Bank Deposits
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-600">
            +{formatINR(totalDeposits)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500">
            Total P2P Sent
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900">
            -{formatINR(totalSent)}
          </div>
        </div>
      </div>

      <TransactionsList items={items} />
    </div>
  );
}
