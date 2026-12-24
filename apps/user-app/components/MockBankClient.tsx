"use client";

import { simulateBankDecision } from "@/app/actions/onramp";
import { formatINR } from "@/lib/money";
import { Badge } from "@repo/ui/badge";
import { Button } from "@repo/ui/button";
import {
  ArrowLeft,
  CheckCircle2,
  Landmark,
  Lock,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface MockBankClientProps {
  token: string;
  provider: string;
  amount: number;
  status: "Processing" | "Success" | "Failure";
  userName: string;
}

export function MockBankClient({
  token,
  provider,
  amount,
  status,
  userName,
}: MockBankClientProps) {
  const router = useRouter();
  const [busy, setBusy] = useState<"Success" | "Failure" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleDecision(decision: "Success" | "Failure") {
    setError(null);
    setBusy(decision);

    try {
      const res = await simulateBankDecision({ token, decision });
      if (!res.ok) {
        setError(res.message);
        return;
      }

      const flag = res.status === "Success" ? "success" : "failure";
      router.push(`/transfer?status=${flag}`);
      router.refresh();
    } catch {
      setError("Failed to notify Rampify webhook.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-12 text-slate-100">
      <div className="mx-auto max-w-md space-y-6">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <Link
            href="/transfer"
            className="inline-flex items-center gap-1.5 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Cancel & return to Rampify
          </Link>
          <span className="inline-flex items-center gap-1 text-emerald-400">
            <Lock className="h-3 w-3" />
            Simulated Gateway
          </span>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800 text-emerald-400">
                <Landmark className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-base font-semibold text-white">
                  {provider}
                </h1>
                <p className="text-xs text-slate-400">
                  NetBanking Payment Simulator
                </p>
              </div>
            </div>
            <Badge
              tone={
                status === "Success"
                  ? "success"
                  : status === "Failure"
                    ? "danger"
                    : "warning"
              }
            >
              {status}
            </Badge>
          </div>

          <div className="my-6 space-y-4">
            <div className="rounded-xl bg-slate-950 p-4 text-center">
              <div className="text-xs tracking-wider text-slate-400 uppercase">
                Paying Rampify Wallet ({userName})
              </div>
              <div className="mt-2 font-mono text-3xl font-bold text-white">
                {formatINR(amount)}
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
              <div className="text-slate-400">Secret On-Ramp Token</div>
              <div className="break-all font-mono text-slate-200">{token}</div>
            </div>

            <p className="text-xs leading-relaxed text-slate-400">
              Clicking <strong className="text-slate-200">Approve</strong>{" "}
              triggers a signed{" "}
              <code className="text-emerald-400">POST /hdfcWebhook</code>{" "}
              callback with this secret token to Rampify&apos;s Express webhook
              server (port 3003).
            </p>
          </div>

          {error ? (
            <div className="mb-4 rounded-xl border border-rose-800 bg-rose-950/60 px-4 py-3 text-xs text-rose-200">
              {error}
            </div>
          ) : null}

          {status === "Processing" ? (
            <div className="space-y-3">
              <Button
                variant="emerald"
                fullWidth
                disabled={busy !== null}
                onClick={() => handleDecision("Success")}
              >
                <CheckCircle2 className="h-4 w-4" />
                {busy === "Success"
                  ? "Sending Success Webhook..."
                  : `Approve & Pay ${formatINR(amount)}`}
              </Button>
              <Button
                variant="danger"
                fullWidth
                disabled={busy !== null}
                onClick={() => handleDecision("Failure")}
              >
                <XCircle className="h-4 w-4" />
                {busy === "Failure"
                  ? "Sending Failure Webhook..."
                  : "Simulate Bank Failure"}
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 text-center text-xs text-slate-300">
                This transaction is already marked <strong>{status}</strong>.
                Replaying the webhook would be safely ignored (idempotent).
              </div>
              <Link href="/transfer">
                <Button variant="secondary" fullWidth>
                  Return to Rampify Transfer
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
