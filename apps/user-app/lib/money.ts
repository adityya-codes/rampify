export type Paise = number;

/** Converts a user-entered rupee amount (e.g. 250.5) into integer paise (25050). */
export function toPaise(rupees: number): Paise {
  return Math.round(rupees * 100);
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
