export type Paise = number;

export const MIN_AMOUNT_RUPEES = 1;
export const MAX_AMOUNT_RUPEES = 100000;

const RUPEE_AMOUNT_REGEX = /^\d+(\.\d{1,2})?$/;

export type ParseAmountResult =
  | { ok: true; paise: Paise; rupees: number }
  | { ok: false; message: string };

/**
 * Strictly parses a user-entered rupee amount into exact integer paise.
 * Rejects negative values, scientific notation, and more than 2 decimal places
 * instead of silently rounding.
 */
export function parseRupeesToPaise(
  raw: number | string
): ParseAmountResult {
  const text = String(raw).trim();
  if (!RUPEE_AMOUNT_REGEX.test(text)) {
    return {
      ok: false,
      message: "Enter a positive amount with at most 2 decimal places.",
    };
  }

  const [wholePart = "0", fracPart = ""] = text.split(".");
  const paise = Number(wholePart) * 100 + Number(fracPart.padEnd(2, "0"));
  const rupees = paise / 100;

  if (
    !Number.isSafeInteger(paise) ||
    paise < MIN_AMOUNT_RUPEES * 100 ||
    paise > MAX_AMOUNT_RUPEES * 100
  ) {
    return {
      ok: false,
      message: `Enter an amount between ₹${MIN_AMOUNT_RUPEES} and ₹${MAX_AMOUNT_RUPEES.toLocaleString("en-IN")}.`,
    };
  }

  return { ok: true, paise, rupees };
}

/** Formats integer paise into a clean Indian Rupee string (e.g. ₹250.50). */
export function formatINR(paise: Paise): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(paise / 100);
}
