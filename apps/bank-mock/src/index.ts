import "dotenv/config";
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { z } from "zod";

const app: Express = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "16kb" }));

const payBodySchema = z.object({
  token: z.string().trim().min(1).max(128),
  status: z.enum(["Success", "Failure"]),
});

const WEBHOOK_TIMEOUT_MS = 8000;

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatINR(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(paise / 100);
}

function resolveWebhookUrl(): string | null {
  const configured = process.env.WEBHOOK_URL?.trim();
  const isProd =
    process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);

  const raw =
    configured || (isProd ? "" : "http://localhost:3003/hdfcWebhook");
  if (!raw) return null;

  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "rampify-bank-mock",
    configured: Boolean(resolveWebhookUrl() && process.env.WEBHOOK_SECRET),
  });
});

app.get("/", (req, res) => {
  const token =
    typeof req.query.token === "string" ? req.query.token.trim() : "";
  const provider =
    typeof req.query.provider === "string" && req.query.provider.trim()
      ? req.query.provider.trim().slice(0, 64)
      : "HDFC Bank";
  const amountPaise = Number(req.query.amount ?? 0);

  if (
    !token ||
    token.length > 128 ||
    !Number.isSafeInteger(amountPaise) ||
    amountPaise <= 0
  ) {
    res.status(400).send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Bank Gateway — Missing Token</title>
    <script src="https://cdn.tailwindcss.com"></script>
  </head>
  <body class="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-slate-100">
    <div class="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center">
      <h1 class="text-lg font-semibold text-white">Invalid Payment Link</h1>
      <p class="mt-2 text-sm text-slate-400">
        Start a deposit from Rampify (&ldquo;Add Money&rdquo;) so it passes a valid secret token and integer amount here.
      </p>
    </div>
  </body>
</html>`);
    return;
  }

  const safeProvider = escapeHtml(provider);
  const safeToken = escapeHtml(token);
  const formattedAmount = escapeHtml(formatINR(amountPaise));

  res.send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${safeProvider} — Payment Simulator</title>
    <script src="https://cdn.tailwindcss.com"></script>
  </head>
  <body class="min-h-screen bg-slate-950 px-4 py-12 text-slate-100">
    <div class="mx-auto max-w-md space-y-5">
      <div class="flex items-center justify-between text-xs text-slate-400">
        <span class="font-medium text-slate-300">Standalone Bank Service</span>
        <span class="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-emerald-400 ring-1 ring-emerald-500/30">
          Decoupled Gateway
        </span>
      </div>

      <div class="rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
        <div class="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <h1 class="text-base font-semibold text-white">${safeProvider} NetBanking</h1>
            <p class="text-xs text-slate-400">External Bank Payment Simulator</p>
          </div>
          <span id="status-badge" class="rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-300 ring-1 ring-amber-500/30">
            Waiting
          </span>
        </div>

        <div class="my-6 space-y-4">
          <div class="rounded-xl bg-slate-950 p-4 text-center">
            <div class="text-xs tracking-wider text-slate-400 uppercase">Paying Merchant: Rampify Wallet</div>
            <div class="mt-2 font-mono text-3xl font-bold text-white">${formattedAmount}</div>
          </div>

          <div class="space-y-1 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
            <div class="text-slate-400">Secret Reference Token</div>
            <div class="break-all font-mono text-slate-200">${safeToken}</div>
          </div>

          <p class="text-xs leading-relaxed text-slate-400">
            Clicking Approve triggers an authenticated server-to-server callback
            to Rampify&apos;s webhook service with the shared secret header.
          </p>
        </div>

        <div id="result-box" class="mb-4 hidden rounded-xl border p-3 text-xs"></div>

        <div id="action-buttons" class="space-y-3">
          <button
            id="approve-btn"
            onclick="sendDecision('Success')"
            class="w-full cursor-pointer rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
          >
            Approve &amp; Pay ${formattedAmount}
          </button>
          <button
            id="decline-btn"
            onclick="sendDecision('Failure')"
            class="w-full cursor-pointer rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
          >
            Simulate Bank Failure
          </button>
        </div>

        <div id="done-buttons" class="mt-3 hidden space-y-2.5">
          <button
            id="replay-btn"
            onclick="sendDecision('Success')"
            class="w-full cursor-pointer rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
          >
            Test Idempotency (Replay Webhook)
          </button>
          <button
            onclick="window.close()"
            class="w-full cursor-pointer rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-white"
          >
            Close Bank Tab
          </button>
        </div>
      </div>
    </div>

    <script>
      const TOKEN = ${JSON.stringify(token).replaceAll("<", "\\u003c")};

      async function sendDecision(status) {
        const approveBtn = document.getElementById("approve-btn");
        const declineBtn = document.getElementById("decline-btn");
        const replayBtn = document.getElementById("replay-btn");
        const badge = document.getElementById("status-badge");
        const resultBox = document.getElementById("result-box");
        const actionButtons = document.getElementById("action-buttons");
        const doneButtons = document.getElementById("done-buttons");

        approveBtn.disabled = true;
        declineBtn.disabled = true;
        if (replayBtn) replayBtn.disabled = true;

        try {
          const res = await fetch("/pay", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token: TOKEN, status }),
          });
          const data = await res.json();

          resultBox.classList.remove("hidden");
          if (!res.ok) {
            resultBox.className = "mb-4 rounded-xl border border-rose-800 bg-rose-950/60 p-3 text-xs text-rose-200";
            resultBox.textContent = "Webhook error (" + res.status + "): " + (data.message || "Unknown error");
            approveBtn.disabled = false;
            declineBtn.disabled = false;
            if (replayBtn) replayBtn.disabled = false;
            return;
          }

          const finalStatus = data.status || status;
          badge.textContent = finalStatus;
          badge.className = finalStatus === "Success"
            ? "rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/30"
            : "rounded-full bg-rose-500/10 px-2.5 py-0.5 text-xs font-medium text-rose-300 ring-1 ring-rose-500/30";

          resultBox.className = "mb-4 rounded-xl border border-emerald-800 bg-emerald-950/50 p-3 font-mono text-xs text-emerald-200";
          resultBox.textContent = "Webhook Response: " + JSON.stringify(data);

          actionButtons.classList.add("hidden");
          doneButtons.classList.remove("hidden");
          if (replayBtn) replayBtn.disabled = false;
        } catch (err) {
          resultBox.classList.remove("hidden");
          resultBox.className = "mb-4 rounded-xl border border-rose-800 bg-rose-950/60 p-3 text-xs text-rose-200";
          resultBox.textContent = "Could not reach bank-mock server.";
          approveBtn.disabled = false;
          declineBtn.disabled = false;
          if (replayBtn) replayBtn.disabled = false;
        }
      }
    </script>
  </body>
</html>`);
});

app.post("/pay", async (req, res) => {
  const parsed = payBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid request body" });
    return;
  }

  const webhookUrl = resolveWebhookUrl();
  const webhookSecret = process.env.WEBHOOK_SECRET;

  if (!webhookUrl || !webhookSecret) {
    console.error("Missing WEBHOOK_URL or WEBHOOK_SECRET in bank-mock");
    res.status(500).json({
      message: "Bank simulator is missing WEBHOOK_URL or WEBHOOK_SECRET",
    });
    return;
  }

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-webhook-secret": webhookSecret,
      },
      body: JSON.stringify(parsed.data),
      signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
    });

    const data = (await response.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    res.status(response.status).json(data);
  } catch (err) {
    const isTimeout =
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError");
    console.error("Failed to reach webhook server:", err);
    res.status(isTimeout ? 504 : 502).json({
      message: isTimeout
        ? "Timed out waiting for Rampify webhook service."
        : "Could not reach Rampify webhook service.",
    });
  }
});

app.use(
  (err: unknown, _req: Request, res: Response, _next: NextFunction): void => {
    void _next;
    const status =
      typeof err === "object" && err !== null && "status" in err
        ? Number((err as { status?: unknown }).status)
        : 500;
    if (status === 400) {
      res.status(400).json({ message: "Malformed JSON request body" });
      return;
    }
    if (status === 413) {
      res.status(413).json({ message: "Payload too large" });
      return;
    }
    console.error("Unhandled bank-mock error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
);

const port = Number(process.env.PORT ?? 3004);
if (!process.env.VERCEL) {
  app.listen(port, () => {
    console.log(`Mock Bank server listening on http://localhost:${port}`);
  });
}

export default app;
