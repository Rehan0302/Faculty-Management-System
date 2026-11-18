/** Inclusive number of calendar days between two ISO dates (matches the database rule). */
export function leaveDays(start: string, end: string): number {
  if (!start || !end) return 0;
  const s = Date.parse(`${start}T00:00:00Z`);
  const e = Date.parse(`${end}T00:00:00Z`);
  if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 0;
  return Math.round((e - s) / 86_400_000) + 1;
}

export type BalanceRow = { allotted: number; used: number };

/** Days still available once approved leave and pending requests are deducted. */
export function availableDays(balance: BalanceRow, pendingDays: number): number {
  return Math.max(0, Number(balance.allotted) - Number(balance.used) - pendingDays);
}

/** Weighted appraisal score: teaching 50%, research 30%, service 20% (matches the database). */
export function overallScore(teaching: number, research: number, service: number): number {
  return Math.round((teaching * 0.5 + research * 0.3 + service * 0.2) * 10) / 10;
}

export function scoreBand(score: number): { label: string; variant: "success" | "info" | "warning" | "danger" } {
  if (score >= 85) return { label: "Outstanding", variant: "success" };
  if (score >= 70) return { label: "Very good", variant: "info" };
  if (score >= 50) return { label: "Satisfactory", variant: "warning" };
  return { label: "Needs improvement", variant: "danger" };
}
