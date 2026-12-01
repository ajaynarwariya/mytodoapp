// App limits and blocking rules. Pure logic, unit tested.
// The Android blocker (AysaBlockerService.kt) follows the same rules as `blockReason` below.

export type AppMode = 'strict' | 'gentle' | 'free';

export interface AppRule {
  mode: AppMode;
  /** Daily limit in minutes; 0 = no daily limit (bedtime/focus blocking can still apply to strict apps). */
  limit: number;
}

export interface BlockRules {
  enabled: boolean;
  apps: Record<string, AppRule>;
  bedtimeBlock: boolean;
  focusBlock: boolean;
}

/** Apps that can never be set to Strict, whatever the user chooses. */
export const NEVER_BLOCK = [
  'com.android.dialer',
  'com.google.android.dialer',
  'com.samsung.android.dialer',
  'com.android.phone',
  'com.android.server.telecom',
  'com.android.contacts',
  'com.google.android.contacts',
  'com.android.mms',
  'com.google.android.apps.messaging',
  'com.samsung.android.messaging',
  'com.android.settings',
  'com.android.emergency',
  'com.google.android.apps.maps',
  'com.android.camera',
  'com.android.camera2',
  'com.google.android.GoogleCamera',
  'com.miui.securitycenter',
];

export function canBeStrict(pkg: string, ownPkg: string): boolean {
  return pkg !== ownPkg && !NEVER_BLOCK.includes(pkg) && !/dialer|telecom|\.phone$|emergency/.test(pkg);
}

const ORDER: Record<AppMode, number> = { free: 0, gentle: 1, strict: 2 };

/** True if `next` lets you use an app more than `prev` (higher limit, softer mode, or blocking turned off). */
export function isLoosening(prev: BlockRules, next: BlockRules): boolean {
  if (prev.enabled && !next.enabled) return true;
  if (prev.bedtimeBlock && !next.bedtimeBlock) return true;
  if (prev.focusBlock && !next.focusBlock) return true;
  for (const [pkg, p] of Object.entries(prev.apps)) {
    const n = next.apps[pkg] ?? { mode: 'free', limit: 0 };
    if (ORDER[n.mode] < ORDER[p.mode]) return true;
    if (n.mode === p.mode && p.limit > 0 && (n.limit === 0 || n.limit > p.limit)) return true;
  }
  return false;
}

export interface PendingChange {
  rules: BlockRules;
  effectiveDay: string; // dayKey when it starts
}

/** Strict mode: tightening applies now, loosening waits until tomorrow. */
export function applyChange(
  current: BlockRules,
  next: BlockRules,
  strictMode: boolean,
  tomorrow: string,
): { rules: BlockRules; pending: PendingChange | null } {
  if (!strictMode || !isLoosening(current, next)) return { rules: next, pending: null };
  return { rules: current, pending: { rules: next, effectiveDay: tomorrow } };
}

/** Takes a waiting change once its day has come. */
export function settlePending(rules: BlockRules, pending: PendingChange | null, today: string) {
  if (pending && pending.effectiveDay <= today) return { rules: pending.rules, pending: null };
  return { rules, pending };
}

function mins(t: string) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export function inWindow(now: Date, from: string, to: string): boolean {
  const n = now.getHours() * 60 + now.getMinutes();
  const a = mins(from);
  const b = mins(to);
  return a <= b ? n >= a && n < b : n >= a || n < b;
}

export type BlockReason = 'limit' | 'bedtime' | 'focus' | null;

/** Why an app would be blocked right now (same rules as the Android blocker). */
export function blockReason(
  pkg: string,
  rules: BlockRules,
  ctx: { now: Date; usedMin: number; sleep: string; wake: string; focusUntil: number; unlockedUntil: number; ownPkg: string },
): BlockReason {
  if (!rules.enabled || !canBeStrict(pkg, ctx.ownPkg)) return null;
  const r = rules.apps[pkg];
  if (!r || r.mode !== 'strict') return null;
  if (ctx.unlockedUntil > ctx.now.getTime()) return null;
  if (rules.focusBlock && ctx.focusUntil > ctx.now.getTime()) return 'focus';
  if (rules.bedtimeBlock && inWindow(ctx.now, ctx.sleep, ctx.wake)) return 'bedtime';
  if (r.limit > 0 && ctx.usedMin >= r.limit) return 'limit';
  return null;
}

/** Gentle apps over their limit that have not been nudged today. */
export function gentleOverLimit(rules: BlockRules, usedMin: Record<string, number>, nudged: string[]): string[] {
  if (!rules.enabled) return [];
  return Object.entries(rules.apps)
    .filter(([pkg, r]) => r.mode === 'gentle' && r.limit > 0 && (usedMin[pkg] ?? 0) >= r.limit && !nudged.includes(pkg))
    .map(([pkg]) => pkg);
}
