"use client";

import { createOnRampTransaction } from "@/app/actions/onramp";
import { Button } from "@repo/ui/button";
import { Card } from "@repo/ui/card";
import { Select } from "@repo/ui/select";
import { TextInput } from "@repo/ui/text-input";
import { ArrowRight, Landmark } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

const BANK_OPTIONS = [
  { key: "HDFC Bank", value: "HDFC Bank NetBanking" },
  { key: "Axis Bank", value: "Axis Bank NetBanking" },
  { key: "ICICI Bank", value: "ICICI Bank NetBanking" },
];

const QUICK_AMOUNTS = [100, 500, 1000, 2500];

export function AddMoneyForm() {
  const router = useRouter();
  const [amount, setAmount] = useState("500");
  const [provider, setProvider] = useState(BANK_OPTIONS[0]!.key);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = Number(amount);
    if (!Number.isFinite(parsed) || parsed < 1) {
      setError("Enter a valid amount of at least ₹1.");
      return;
    }

    setBusy(true);
    try {
      const res = await createOnRampTransaction({
        provider,
        amountRupees: parsed,
      });

      if (!res.ok) {
        setError(res.message);
        return;
      }

      router.push(`/mock-bank?token=${encodeURIComponent(res.token)}`);
    } catch {
      setError("Failed to start bank deposit. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card
      title="Add Money from Bank"
      subtitle="Creates a pending on-ramp token and opens the Mock Bank gateway."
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

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        ) : null}

        <Button type="submit" fullWidth disabled={busy}>
          <Landmark className="h-4 w-4" />
          {busy ? "Creating Bank Token..." : "Proceed to Bank"}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </form>
    </Card>
  );
}
