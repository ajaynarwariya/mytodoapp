// Backup file format and validation. Pure, unit tested.

/** Every place Aysa keeps data. */
export const STORE_KEYS = ['aysa-v1', 'aysa-money-v1', 'aysa-health-v1', 'aysa-plan-v1', 'aysa-life-v1'] as const;

export interface BackupFile {
  app: 'aysa';
  format: 1;
  exportedAt: string;
  data: Record<string, string>;
}

/** Checks a backup file before anything is replaced. Returns an error message, or null if it is fine. */
export function validateBackup(x: unknown): string | null {
  const b = x as Partial<BackupFile>;
  if (!b || b.app !== 'aysa' || b.format !== 1 || typeof b.data !== 'object' || !b.data) return 'This is not an Aysa backup file.';
  const keys = Object.keys(b.data);
  if (!keys.length || keys.some((k) => !(STORE_KEYS as readonly string[]).includes(k))) return 'This backup file is damaged or from another app.';
  for (const k of keys) {
    try {
      JSON.parse(b.data[k]);
    } catch {
      return 'This backup file is damaged.';
    }
  }
  return null;
}
