const DAY_MS = 24 * 60 * 60 * 1000;

// Share of a direct mint's reward lost by claiming late, in percent.
// Mirrors _penalty() in the XEN contract: min(2^(daysLate + 3) / 7 - 1, 99), in whole numbers.
export function latePenaltyPct(maturity: Date, now: Date = new Date()): number {
  const daysLate = Math.floor((now.getTime() - maturity.getTime()) / DAY_MS);
  if (daysLate < 0) return 0;
  if (daysLate > 6) return 99;
  return Math.min(Math.floor(2 ** (daysLate + 3) / 7) - 1, 99);
}
