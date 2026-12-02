import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { normalizeMerchant, type Budgets, type Tx } from '../lib/money/money';
import type { Bill, Debt, Goal } from '../lib/money/plans';

export interface MoneyState {
  txs: Tx[];
  budgets: Budgets;
  /** Merchant → category the user chose, so the next payment there is auto-categorised. */
  memory: Record<string, string>;
  smsAutoAdd: boolean;
  /** Newest SMS date already read. */
  lastSmsDate: number;
  /** Budget alerts already sent ("2026-12|Food|80"). */
  alertsSent: string[];
  bills: Bill[];
  goals: Goal[];
  debts: Debt[];
  /** Your name as banks write it, to spot transfers to yourself. */
  myName: string;
  /** Your own UPI IDs. */
  myVpas: string[];
  /** Payee → always (true) or never (false) an own transfer, from your choices. */
  transferMemory: Record<string, boolean>;
  /** "HDFC|1234" → name you gave it. */
  accountNames: Record<string, string>;
  /** Accounts left out of the total balance (e.g. a family member's). */
  hiddenAccounts: string[];
  /** Bank SMS Aysa could not read. */
  unread: UnreadSms[];
  /** Version of the SMS reader that last read your inbox; a newer one reads it again once. */
  smsVersion: number;

  addTx: (t: Tx) => void;
  addMany: (ts: Tx[]) => void;
  updateTx: (id: string, patch: Partial<Tx>) => void;
  deleteTx: (id: string) => void;
  removeTxs: (ids: string[]) => void;
  /** Confirm a category and remember it for this merchant. */
  review: (id: string, category: string) => void;
  setBudgets: (b: Budgets) => void;
  setSmsAutoAdd: (v: boolean) => void;
  setLastSmsDate: (t: number) => void;
  markAlertsSent: (keys: string[]) => void;
  saveBill: (b: Bill) => void;
  deleteBill: (id: string) => void;
  markBillPaid: (id: string, period: string, paid: boolean) => void;
  saveGoal: (g: Goal) => void;
  deleteGoal: (id: string) => void;
  saveDebt: (d: Debt) => void;
  deleteDebt: (id: string) => void;
  /** Mark (or unmark) a payment as money moved between your own accounts, and remember the payee. */
  setTransfer: (id: string, transfer: boolean) => void;
  applyTransfers: (m: Map<string, boolean>) => void;
  setMyName: (v: string) => void;
  setMyVpas: (v: string[]) => void;
  renameAccount: (key: string, name: string) => void;
  toggleHiddenAccount: (key: string) => void;
  addUnread: (list: UnreadSms[]) => void;
  dismissUnread: (id: string | 'all') => void;
  setSmsVersion: (v: number) => void;
  /** Fill in details a newer SMS reader knows, for payments already saved. */
  enrichTxs: (byId: Record<string, Partial<Tx>>) => void;
}

export interface UnreadSms {
  id: string;
  address: string;
  body: string;
  date: number;
}

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
}

const MAX_TXS = 10_000;

export const useMoney = create<MoneyState>()(
  persist(
    (set) => ({
      txs: [],
      budgets: { monthly: 0, categories: {} },
      memory: {},
      smsAutoAdd: true,
      lastSmsDate: 0,
      alertsSent: [],
      bills: [],
      goals: [],
      debts: [],
      myName: '',
      myVpas: [],
      transferMemory: {},
      accountNames: {},
      hiddenAccounts: [],
      unread: [],
      smsVersion: 1,

      addTx: (t) => set((s) => ({ txs: [...s.txs, t].sort((a, b) => b.date - a.date).slice(0, MAX_TXS) })),
      addMany: (ts) => set((s) => ({ txs: [...s.txs, ...ts].sort((a, b) => b.date - a.date).slice(0, MAX_TXS) })),
      updateTx: (id, patch) => set((s) => ({ txs: s.txs.map((t) => (t.id === id ? { ...t, ...patch } : t)).sort((a, b) => b.date - a.date) })),
      deleteTx: (id) => set((s) => ({ txs: s.txs.filter((t) => t.id !== id) })),
      removeTxs: (ids) => set((s) => {
        const gone = new Set(ids);
        return { txs: s.txs.filter((t) => !gone.has(t.id)) };
      }),
      review: (id, category) =>
        set((s) => {
          const t = s.txs.find((x) => x.id === id);
          const key = normalizeMerchant(t?.merchant);
          return {
            txs: s.txs.map((x) => (x.id === id ? { ...x, category, reviewed: true } : x)),
            memory: key ? { ...s.memory, [key]: category } : s.memory,
          };
        }),
      setBudgets: (budgets) => set({ budgets }),
      setSmsAutoAdd: (smsAutoAdd) => set({ smsAutoAdd }),
      setLastSmsDate: (lastSmsDate) => set({ lastSmsDate }),
      markAlertsSent: (keys) => set((s) => ({ alertsSent: [...s.alertsSent, ...keys].slice(-200) })),
      saveBill: (b) => set((s) => ({ bills: upsert(s.bills, b) })),
      deleteBill: (id) => set((s) => ({ bills: s.bills.filter((b) => b.id !== id) })),
      markBillPaid: (id, period, paid) =>
        set((s) => ({
          bills: s.bills.map((b) =>
            b.id !== id ? b : { ...b, paid: paid ? [...new Set([...b.paid, period])].slice(-36) : b.paid.filter((p) => p !== period) },
          ),
        })),
      saveGoal: (g) => set((s) => ({ goals: upsert(s.goals, g) })),
      deleteGoal: (id) => set((s) => ({ goals: s.goals.filter((g) => g.id !== id) })),
      saveDebt: (d) => set((s) => ({ debts: upsert(s.debts, d) })),
      deleteDebt: (id) => set((s) => ({ debts: s.debts.filter((d) => d.id !== id) })),
      setTransfer: (id, transfer) =>
        set((s) => {
          const t = s.txs.find((x) => x.id === id);
          const key = normalizeMerchant(t?.merchant);
          return {
            txs: s.txs.map((x) => (x.id === id ? { ...x, transfer, transferByUser: true, reviewed: transfer ? true : x.reviewed } : x)),
            transferMemory: key ? { ...s.transferMemory, [key]: transfer } : s.transferMemory,
          };
        }),
      applyTransfers: (m) =>
        set((s) => {
          let changed = false;
          const txs = s.txs.map((t) => {
            if (!m.has(t.id) || t.transferByUser) return t;
            const v = m.get(t.id)!;
            if (!!t.transfer === v) return t;
            changed = true;
            return { ...t, transfer: v, reviewed: v ? true : t.reviewed };
          });
          return changed ? { txs } : {};
        }),
      setMyName: (myName) => set({ myName }),
      setMyVpas: (myVpas) => set({ myVpas }),
      renameAccount: (key, name) =>
        set((s) => {
          const accountNames = { ...s.accountNames };
          if (name.trim()) accountNames[key] = name.trim();
          else delete accountNames[key];
          return { accountNames };
        }),
      toggleHiddenAccount: (key) =>
        set((s) => ({ hiddenAccounts: s.hiddenAccounts.includes(key) ? s.hiddenAccounts.filter((k) => k !== key) : [...s.hiddenAccounts, key] })),
      addUnread: (list) =>
        set((s) => {
          const have = new Set(s.unread.map((u) => u.id));
          const fresh = list.filter((u) => !have.has(u.id));
          return fresh.length ? { unread: [...fresh, ...s.unread].sort((a, b) => b.date - a.date).slice(0, 200) } : {};
        }),
      dismissUnread: (id) => set((s) => ({ unread: id === 'all' ? [] : s.unread.filter((u) => u.id !== id) })),
      setSmsVersion: (smsVersion) => set({ smsVersion }),
      enrichTxs: (byId) => set((s) => ({ txs: s.txs.map((t) => (byId[t.id] ? { ...t, ...byId[t.id] } : t)) })),
    }),
    {
      name: 'aysa-money-v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        txs: s.txs,
        budgets: s.budgets,
        memory: s.memory,
        smsAutoAdd: s.smsAutoAdd,
        lastSmsDate: s.lastSmsDate,
        alertsSent: s.alertsSent,
        bills: s.bills,
        goals: s.goals,
        debts: s.debts,
        myName: s.myName,
        myVpas: s.myVpas,
        transferMemory: s.transferMemory,
        accountNames: s.accountNames,
        hiddenAccounts: s.hiddenAccounts,
        unread: s.unread,
        smsVersion: s.smsVersion,
      }),
      merge: (persisted, current) => ({ ...current, ...((persisted ?? {}) as Partial<MoneyState>) }),
    },
  ),
);

export function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
