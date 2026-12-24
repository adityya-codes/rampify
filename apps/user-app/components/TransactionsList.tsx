"use client";

import { formatINR } from "@/lib/money";
import type { ActivityItem } from "@/lib/wallet";
import { Badge } from "@repo/ui/badge";
import { Card } from "@repo/ui/card";
import { ArrowDownLeft, ArrowUpRight, Landmark } from "lucide-react";
import { useState } from "react";

type FilterKind = "ALL" | "ONRAMP" | "P2P_SENT" | "P2P_RECEIVED";

const FILTERS: { key: FilterKind; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "ONRAMP", label: "Bank Deposits" },
  { key: "P2P_SENT", label: "P2P Sent" },
  { key: "P2P_RECEIVED", label: "P2P Received" },
];

export function TransactionsList({ items }: { items: ActivityItem[] }) {
  const [filter, setFilter] = useState<FilterKind>("ALL");

  const visible =
    filter === "ALL" ? items : items.filter((item) => item.kind === filter);

  return (
    <Card
      title="Unified Ledger"
      subtitle="All bank on-ramp deposits and P2P wallet transfers"
      action={
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                filter === f.key
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      }
    >
      {visible.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500">
          No matching transactions found.
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {visible.map((item) => {
            const isCredit = item.amount > 0;
            const Icon =
              item.kind === "ONRAMP"
                ? Landmark
                : isCredit
                  ? ArrowDownLeft
                  : ArrowUpRight;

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
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-slate-900">
                      {item.title}
                    </div>
                    <div className="text-xs text-slate-500">
                      {item.subtitle} ·{" "}
                      {new Date(item.timestamp).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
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
  );
}
