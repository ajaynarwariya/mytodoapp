// Which sections show on the Health screen, and in what order. Pure logic, unit tested.

export const HEALTH_TABS = ['water', 'medicine', 'meals', 'steps', 'weight', 'doctor', 'sleep', 'mood'] as const;
export type HealthTab = (typeof HEALTH_TABS)[number];

/** Shown when nothing was customised. */
export const DEFAULT_HEALTH_TABS: HealthTab[] = ['water', 'medicine', 'meals', 'steps', 'weight', 'doctor'];

/** More than this and the tab labels get too small to read on a phone. */
export const MAX_HEALTH_TABS = 6;

/** Saved list, cleaned: known sections only, no repeats, at least one, at most the maximum. */
export function cleanTabs(saved: readonly string[] | undefined): HealthTab[] {
  const known = (saved ?? DEFAULT_HEALTH_TABS).filter((t): t is HealthTab => (HEALTH_TABS as readonly string[]).includes(t));
  const list = [...new Set(known)].slice(0, MAX_HEALTH_TABS);
  return list.length ? list : [...DEFAULT_HEALTH_TABS];
}

/** Sections that can still be added, in their usual order. */
export function hiddenTabs(shown: readonly HealthTab[]): HealthTab[] {
  return HEALTH_TABS.filter((t) => !shown.includes(t));
}

/** Show a section (at the end) or hide it. The last one can't be hidden; nothing is added past the maximum. */
export function toggleTab(shown: readonly HealthTab[], tab: HealthTab): HealthTab[] {
  if (shown.includes(tab)) return shown.length > 1 ? shown.filter((t) => t !== tab) : [...shown];
  return shown.length < MAX_HEALTH_TABS ? [...shown, tab] : [...shown];
}

/** Move a section one place left (-1) or right (+1). */
export function moveTab(shown: readonly HealthTab[], tab: HealthTab, by: -1 | 1): HealthTab[] {
  const i = shown.indexOf(tab);
  const j = i + by;
  if (i < 0 || j < 0 || j >= shown.length) return [...shown];
  const next = [...shown];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}
