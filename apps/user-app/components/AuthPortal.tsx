"use client";

import { registerUser } from "@/app/actions/auth";
import { Badge } from "@repo/ui/badge";
import { Button } from "@repo/ui/button";
import { TextInput } from "@repo/ui/text-input";
import { ArrowRight, Landmark, ShieldCheck, Wallet, Zap } from "lucide-react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Mode = "signin" | "signup";

export function AuthPortal() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");

  // Sign In fields
  const [signinPhone, setSigninPhone] = useState("");
  const [signinPassword, setSigninPassword] = useState("");

  // Sign Up fields
  const [name, setName] = useState("");
  const [signupPhone, setSignupPhone] = useState("");
  const [signupPassword, setSignupPassword] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
  }

  async function loginWithCredentials(phone: string, password: string) {
    const res = await signIn("credentials", {
      redirect: false,
      phone,
      password,
    });

    if (!res || res.error) {
      setError(res?.error || "Invalid phone number or password.");
      return false;
    }

    router.push("/dashboard");
    router.refresh();
    return true;
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);

    try {
      await loginWithCredentials(signinPhone, signinPassword);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);

    try {
      const res = await registerUser({
        name,
        phone: signupPhone,
        password: signupPassword,
      });

      if (!res.ok) {
        setError(res.message);
        return;
      }

      // Sign the new user in right away and open their dashboard.
      await loginWithCredentials(signupPhone, signupPassword);
    } catch {
      setError("Could not create account. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function fillDemoUser(phone: string, password: string) {
    switchMode("signin");
    setSigninPhone(phone);
    setSigninPassword(password);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Wallet className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              Rampify
            </span>
          </div>
          <Badge tone="success">Sandbox Mode</Badge>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-6 py-12 lg:grid-cols-12 lg:py-20">
        {/* Left Hero */}
        <div className="space-y-8 lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            Atomic PostgreSQL Wallet & Bank Webhooks
          </div>

          <div className="space-y-4">
            <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
              Your programmable wallet for instant bank top-ups & P2P.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-slate-600">
              Top up from simulated bank gateways via signed webhooks, move
              money between friends with row-locked transactions, and track every
              paise in one clean ledger.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              <div className="mt-3 text-sm font-semibold text-slate-900">
                Clean Auth
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Phone + bcrypt-hashed passwords with separate Sign In & Sign Up.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
              <Landmark className="h-5 w-5 text-slate-900" />
              <div className="mt-3 text-sm font-semibold text-slate-900">
                Bank Webhooks
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Idempotent token verification with a live Mock Bank page.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
              <Zap className="h-5 w-5 text-amber-500" />
              <div className="mt-3 text-sm font-semibold text-slate-900">
                Atomic P2P
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Row-locked PostgreSQL transactions prevent double spending.
              </p>
            </div>
          </div>

          {/* Demo Accounts Helper */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Quick Demo Credentials
            </div>
            <div className="mt-3 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => fillDemoUser("9999999999", "alice")}
                className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs transition hover:border-slate-300 hover:bg-slate-100"
              >
                <span className="font-semibold text-slate-900">Alice</span>{" "}
                <span className="text-slate-500">(9999999999 · ₹200.00)</span>
              </button>
              <button
                type="button"
                onClick={() => fillDemoUser("9999999998", "bob")}
                className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs transition hover:border-slate-300 hover:bg-slate-100"
              >
                <span className="font-semibold text-slate-900">Bob</span>{" "}
                <span className="text-slate-500">(9999999998 · ₹50.00)</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8">
            <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => switchMode("signin")}
                className={`cursor-pointer rounded-lg py-2 text-sm font-medium transition ${
                  mode === "signin"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className={`cursor-pointer rounded-lg py-2 text-sm font-medium transition ${
                  mode === "signup"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Create Account
              </button>
            </div>

            {error ? (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                {error}
              </div>
            ) : null}

            {mode === "signin" ? (
              <form onSubmit={handleSignIn} className="space-y-4">
                <TextInput
                  label="Phone Number"
                  type="tel"
                  prefix="+91"
                  placeholder="9999999999"
                  value={signinPhone}
                  onChange={(v) => {
                    setSigninPhone(v);
                    setError(null);
                  }}
                  required
                />
                <TextInput
                  label="Password"
                  type="password"
                  placeholder="••••••••"
                  value={signinPassword}
                  onChange={(v) => {
                    setSigninPassword(v);
                    setError(null);
                  }}
                  required
                />
                <div className="pt-2">
                  <Button type="submit" fullWidth disabled={busy}>
                    {busy ? "Signing in..." : "Sign In to Wallet"}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSignUp} className="space-y-4">
                <TextInput
                  label="Full Name"
                  placeholder="Aditya Sharma"
                  value={name}
                  onChange={(v) => {
                    setName(v);
                    setError(null);
                  }}
                  required
                />
                <TextInput
                  label="Phone Number"
                  type="tel"
                  prefix="+91"
                  placeholder="9876543210"
                  value={signupPhone}
                  onChange={(v) => {
                    setSignupPhone(v);
                    setError(null);
                  }}
                  required
                />
                <TextInput
                  label="Password"
                  type="password"
                  placeholder="At least 6 characters"
                  value={signupPassword}
                  onChange={(v) => {
                    setSignupPassword(v);
                    setError(null);
                  }}
                  required
                />
                <div className="pt-1">
                  <Button type="submit" fullWidth disabled={busy}>
                    {busy ? "Creating wallet..." : "Create Wallet Account"}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
