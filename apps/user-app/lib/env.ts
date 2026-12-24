/**
 * Returns the validated external bank simulator base URL without a trailing slash.
 * Only falls back to http://localhost:3004 in local non-production development.
 */
export function getBankBaseUrl(): string | null {
  const configured = process.env.NEXT_PUBLIC_BANK_URL?.trim();
  const isProd =
    process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);

  const raw = configured || (isProd ? "" : "http://localhost:3004");
  if (!raw) return null;

  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    return null;
  }
}
