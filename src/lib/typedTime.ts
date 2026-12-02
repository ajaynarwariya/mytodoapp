// Reading times and dates typed by hand. Pure logic, unit tested.

/** "7", "30", PM → 19:30. Null if not a real time. */
export function parseTyped(hour: string, minute: string, pm: boolean): { h: number; m: number } | null {
  const h = Number(hour);
  const m = minute.trim() === '' ? 0 : Number(minute);
  if (!/^\d{1,2}$/.test(hour.trim()) || !Number.isInteger(m) || m < 0 || m > 59) return null;
  if (h < 1 || h > 12) return null;
  return { h: (h % 12) + (pm ? 12 : 0), m };
}

/** "15", "12", "2026" → that day. Two-digit years mean 20xx. Null if not a real date. */
export function parseTypedDate(day: string, month: string, year: string): Date | null {
  if (![day, month, year].every((x) => /^\d{1,4}$/.test(x.trim()))) return null;
  const d = Number(day);
  const mo = Number(month);
  let y = Number(year);
  if (year.trim().length <= 2) y += 2000;
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1900 || y > 2100) return null;
  const r = new Date(y, mo - 1, d, 12, 0, 0, 0);
  return r.getDate() === d && r.getMonth() === mo - 1 ? r : null; // rejects 31 April etc.
}

export function sameOrAfterDay(a: Date, b: Date) {
  return new Date(a.getFullYear(), a.getMonth(), a.getDate()) >= new Date(b.getFullYear(), b.getMonth(), b.getDate());
}
