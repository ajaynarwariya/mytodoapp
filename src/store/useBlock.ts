import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { applyChange, settlePending, type BlockRules, type PendingChange } from '../lib/blocking';
import { addDays, dayKey } from '../lib/schedule';

export interface BlockState {
  rules: BlockRules;
  pending: PendingChange | null;
  /** Strict mode: loosening waits until tomorrow. */
  strictMode: boolean;
  /** When turning strict mode off was requested (it needs a 5-minute wait). */
  strictOffAt: number;
  contactName: string;
  contactPhone: string;
  /** Gentle apps already nudged, per day. */
  nudged: Record<string, string[]>;

  /** Change rules; in strict mode loosening is held until tomorrow. Returns true if it applied now. */
  change: (next: BlockRules) => boolean;
  settle: () => void;
  cancelPending: () => void;
  setStrictMode: (on: boolean) => void;
  requestStrictOff: () => void;
  setContact: (name: string, phone: string) => void;
  markNudged: (day: string, pkgs: string[]) => void;
}

export const STRICT_OFF_WAIT_MS = 5 * 60_000;

export const useBlock = create<BlockState>()(
  persist(
    (set, get) => ({
      rules: { enabled: false, apps: {}, bedtimeBlock: true, focusBlock: true },
      pending: null,
      strictMode: false,
      strictOffAt: 0,
      contactName: '',
      contactPhone: '',
      nudged: {},

      change: (next) => {
        const s = get();
        const r = applyChange(s.rules, next, s.strictMode, dayKey(addDays(new Date(), 1)));
        set({ rules: r.rules, pending: r.pending });
        return !r.pending;
      },
      settle: () => {
        const s = get();
        const r = settlePending(s.rules, s.pending, dayKey(new Date()));
        if (r.rules !== s.rules || r.pending !== s.pending) set(r);
        // Strict mode turns off after its 5-minute wait.
        if (s.strictOffAt && Date.now() - s.strictOffAt >= STRICT_OFF_WAIT_MS) set({ strictMode: false, strictOffAt: 0 });
      },
      cancelPending: () => set({ pending: null }),
      setStrictMode: (on) => (on ? set({ strictMode: true, strictOffAt: 0 }) : set({ strictOffAt: 0, strictMode: false })),
      requestStrictOff: () => set({ strictOffAt: Date.now() }),
      setContact: (contactName, contactPhone) => set({ contactName, contactPhone }),
      markNudged: (day, pkgs) =>
        set((s) => {
          const nudged = { [day]: [...(s.nudged[day] ?? []), ...pkgs] }; // keep today only
          return { nudged };
        }),
    }),
    {
      name: 'aysa-block-v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        rules: s.rules,
        pending: s.pending,
        strictMode: s.strictMode,
        strictOffAt: s.strictOffAt,
        contactName: s.contactName,
        contactPhone: s.contactPhone,
        nudged: s.nudged,
      }),
      merge: (persisted, current) => ({ ...current, ...((persisted ?? {}) as Partial<BlockState>) }),
    },
  ),
);
