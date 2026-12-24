"use client";

import { createOnRampTransaction } from "@/app/actions/onramp";
import { Button } from "@repo/ui/button";
import { Card } from "@repo/ui/card";
import { Select } from "@repo/ui/select";
import { TextInput } from "@repo/ui/text-input";
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Landmark,
  XCircle,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const BANK_OPTIONS = [
  { key: "HDFC Bank", value: "HDFC Bank NetBanking" },
  { key: "Axis Bank", value: "Axis Bank NetBanking" },
  { key: "ICICI Bank", value: "ICICI Bank NetBanking" },
];

const QUICK_AMOUNTS = [100, 500, 1000, 2500];

export function buildBankPortalUrl(
  bankBaseUrl: string,
  params: {
    token: string;
    provider: string;
    amountPaise: number;
  }
): string {
  const query = new URLSearchParams({
    token: params.token,
    provider: params.provider,
    amount: String(params.amountPaise),
  });
  return `${bankBaseUrl}/?${query.toString()}`;
}

export function AddMoneyForm({
  bankBaseUrl,
  hasProcessing,
  tokenStatuses,
}: {
  bankBaseUrl: string | null;
  hasProcessing: boolean;
  tokenStatuses: Record<string, "Processing" | "Success" | "Failure">;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState("500");
  const [provider, setProvider] = useState(BANK_OPTIONS[0]!.key);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeDeposit, setActiveDeposit] = useState<{
    token: string;
    url: string;
  } | null>(null);

  const activeStatus = activeDeposit
    ? (tokenStatuses[activeDeposit.token] ?? "Processing")
    : null;

  // Refresh whenever the user focuses back on this tab, or every 2.5s while any deposit is Processing.
  useEffect(() => {
    const handleFocus = () => router.refresh();
    window.addEventListener("focus", handleFocus);

    if (!hasProcessing && activeStatus !== "Processing") {
      return () => window.removeEventListener("focus", handleFocus);
    }

    const timer = setInterval(() => {
      router.refresh();
    }, 2500);

    return () => {
      window.removeEventListener("focus", handleFocus);
      clearInterval(timer);
    };
  }, [activeStatus, hasProcessing, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setActiveDeposit(null);

    if (!bankBaseUrl) {
      setError(
        "Bank gateway URL is not configured. Set NEXT_PUBLIC_BANK_URL in deployment environment variables."
      );
      return;
    }

    setBusy(true);
    // Open the external bank tab synchronously so browser popup blockers allow it.
    const bankTab = window.open("", "_blank");

    try {
      const res = await createOnRampTransaction({
        provider,
        amountRupees: amount,
      });

      if (!res.ok) {
        bankTab?.close();
        setError(res.message);
        return;
      }

      const bankUrl = buildBankPortalUrl(bankBaseUrl, {
        token: res.token,
        provider: res.provider,
        amountPaise: res.amountPaise,
      });

      if (bankTab) {
        bankTab.location.href = bankUrl;
      } else {
        window.open(bankUrl, "_blank", "noopener,noreferrer");
      }

      setActiveDeposit({ token: res.token, url: bankUrl });
      router.refresh();
    } catch {
      bankTab?.close();
      setError("Failed to start bank deposit. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card
      title="Add Money from Bank"
      subtitle="Creates a pending receipt here and opens the separate Bank Portal in a new tab."
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <TextInput
            label="Amount (INR)"
            type="number"
            prefix="₹"
            placeholder="500"
            value={amount}
            onChange={(v) => {
              setAmount(v);
              setError(null);
            }}
            required
          />
          <div className="mt-2.5 flex flex-wrap gap-2">
            {QUICK_AMOUNTS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setAmount(String(preset));
                  setError(null);
                }}
                className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-100"
              >
                +₹{preset.toLocaleString("en-IN")}
              </button>
            ))}
          </div>
        </div>

        <Select
          label="Select Bank"
          value={provider}
          options={BANK_OPTIONS}
          onSelect={(v) => {
            setProvider(v);
            setError(null);
          }}
        />

        {!bankBaseUrl ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <code>NEXT_PUBLIC_BANK_URL</code> is not configured in this
            environment. Bank top-ups are disabled until it is set.
          </div>
        ) : null}

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        ) : null}

        {activeDeposit && activeStatus === "Processing" ? (
          <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <div className="flex items-center gap-1.5 font-semibold">
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              Waiting for Bank Approval...
            </div>
            <p className="text-amber-800">
              Approve or decline the payment in the Bank Portal tab. This wallet
              updates automatically once the webhook arrives.
            </p>
            <a
              href={activeDeposit.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block font-semibold underline"
            >
              Re-open Bank Portal tab →
            </a>
          </div>
        ) : null}

        {activeDeposit && activeStatus === "Success" ? (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            Bank webhook captured! Your wallet balance has been credited.
          </div>
        ) : null}

        {activeDeposit && activeStatus === "Failure" ? (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
            <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
            Bank declined the payment. Your wallet balance was not changed.
          </div>
        ) : null}

        <Button type="submit" fullWidth disabled={busy || !bankBaseUrl}>
          <Landmark className="h-4 w-4" />
          {busy ? "Creating Bank Token..." : "Proceed to Bank"}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </form>
    </Card>
  );
}
