"use client";

import { p2pTransfer } from "@/app/actions/p2p";
import { Button } from "@repo/ui/button";
import { Card } from "@repo/ui/card";
import { TextInput } from "@repo/ui/text-input";
import { CheckCircle2, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

const QUICK_AMOUNTS = [50, 100, 250, 500];

export function SendMoneyForm({
  currentUserPhone,
}: {
  currentUserPhone: string;
}) {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  // Reuse the same idempotency key if the user retries the exact same submission.
  const idempotencyKeyRef = useRef<string | null>(null);

  const suggestedContact =
    currentUserPhone === "9999999999"
      ? { name: "Bob", phone: "9999999998" }
      : { name: "Alice", phone: "9999999999" };

  function resetFeedbackAndKey() {
    setError(null);
    setSuccess(null);
    idempotencyKeyRef.current = null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = crypto.randomUUID();
    }

    setBusy(true);
    try {
      const res = await p2pTransfer({
        recipientPhone: phone,
        amountRupees: amount,
        idempotencyKey: idempotencyKeyRef.current,
      });

      if (!res.ok) {
        setError(res.message);
        return;
      }

      setSuccess(res.message);
      setPhone("");
      setAmount("");
      idempotencyKeyRef.current = null;
      router.refresh();
    } catch {
      setError("Transfer failed. Please retry — duplicate sends are prevented.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card
      title="Send Money (P2P)"
      subtitle="Instant wallet-to-wallet transfer using row-locked Postgres transactions."
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <TextInput
            label="Recipient Phone Number"
            type="tel"
            prefix="+91"
            placeholder="9999999998"
            value={phone}
            onChange={(v) => {
              setPhone(v);
              resetFeedbackAndKey();
            }}
            required
          />
          <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
            <span>Quick pick:</span>
            <button
              type="button"
              onClick={() => {
                setPhone(suggestedContact.phone);
                resetFeedbackAndKey();
              }}
              className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-100"
            >
              {suggestedContact.name} ({suggestedContact.phone})
            </button>
          </div>
        </div>

        <div>
          <TextInput
            label="Amount (INR)"
            type="number"
            prefix="₹"
            placeholder="100"
            value={amount}
            onChange={(v) => {
              setAmount(v);
              resetFeedbackAndKey();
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
                  resetFeedbackAndKey();
                }}
                className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-100"
              >
                ₹{preset}
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        ) : null}

        {success ? (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            {success}
          </div>
        ) : null}

        <Button type="submit" fullWidth disabled={busy}>
          <Send className="h-4 w-4" />
          {busy ? "Sending..." : "Send Instantly"}
        </Button>
      </form>
    </Card>
  );
}
