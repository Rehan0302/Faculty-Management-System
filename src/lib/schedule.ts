/** Pure helpers for the timetable and summary screens (kept separate so they can be tested). */

export function timeLabel(t: string | null | undefined): string {
  return (t ?? "").slice(0, 5);
}

/** Minutes between two "HH:MM[:SS]" times; 0 when the end is not after the start. */
export function durationMinutes(start: string, end: string): number {
  const m = (t: string) => {
    const [h = "0", mm = "0"] = t.split(":");
    return Number(h) * 60 + Number(mm);
  };
  return Math.max(0, m(end) - m(start));
}

/** Group rows by a key and reduce each group, preserving first-seen order. */
export function groupBy<T, R>(rows: T[], key: (r: T) => string, reduce: (items: T[], k: string) => R): R[] {
  const map = new Map<string, T[]>();
  for (const r of rows) {
    const k = key(r);
    const list = map.get(k);
    if (list) list.push(r);
    else map.set(k, [r]);
  }
  return [...map.entries()].map(([k, items]) => reduce(items, k));
}

export function average(values: number[]): number | null {
  const v = values.filter((n) => Number.isFinite(n));
  if (!v.length) return null;
  return Math.round((v.reduce((s, n) => s + n, 0) / v.length) * 10) / 10;
}
