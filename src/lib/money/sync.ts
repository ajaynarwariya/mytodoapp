import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { AysaSms } from '../../../modules/aysa-usage/sms';
import { budgetAlerts, findDuplicate, formatINR, guessCategory, normalizeMerchant, type Tx } from './money';
import { detectTransfers } from './accounts';
import { isUnreadBankSms, parseBankSms } from './parseSms';
import { daysUntil, matchesBill, nextDue, periodKey } from './plans';
import { newId, useMoney } from '../../store/useMoney';

export const MONEY_CHANNEL = 'money';

export async function setupMoneyChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(MONEY_CHANNEL, {
    name: 'Money',
    description: 'New expenses from bank SMS and budget alerts',
    // eslint-disable-next-line import/namespace
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

/** On first use, look back this far so the current month is filled in. */
const FIRST_IMPORT_DAYS = 31;

/** Bump when the SMS reader learns something new; the inbox is then read again once. */
const SMS_VERSION = 4;

/** Re-checks which payments are money moved between your own accounts. */
export function refreshTransfers() {
  const { txs, myName, myVpas, transferMemory, applyTransfers } = useMoney.getState();
  applyTransfers(detectTransfers(txs, { myName, myVpas, memory: transferMemory }));
}

/**
 * Reads new bank SMS and adds them as transactions (category guessed, waiting for review).
 * Returns how many were added. Safe to call often.
 */
export async function importBankSms(now = Date.now()): Promise<number> {
  const st = useMoney.getState();
  if (!st.smsAutoAdd || !AysaSms.hasPermission()) return 0;
  const firstWindow = now - FIRST_IMPORT_DAYS * 24 * 60 * 60_000;
  // A newer reader goes over the whole first window again to fill in bank, balance and UPI ID.
  const reread = st.lastSmsDate > 0 && st.smsVersion < SMS_VERSION;
  const oldestSms = Math.min(firstWindow, ...st.txs.filter((t) => t.source === 'sms').map((t) => t.date));
  const since = reread ? oldestSms - 60_000 : st.lastSmsDate || firstWindow;
  const inbox = await AysaSms.readInbox(since, 3000);
  if (reread) {
    useMoney.getState().setSmsVersion(SMS_VERSION);
    useMoney.getState().dismissUnread('all'); // rebuilt below with the new rules
  }
  if (!inbox.length) {
    refreshTransfers();
    return 0;
  }

  const added: Tx[] = [];
  const unread: { id: string; address: string; body: string; date: number }[] = [];
  const enrich: Record<string, Partial<Tx>> = {};
  const bySms = new Map(st.txs.filter((t) => t.smsId).map((t) => [t.smsId!, t]));
  const all = () => [...useMoney.getState().txs, ...added];
  const notMoney: string[] = [];
  for (const sms of inbox) {
    const p = parseBankSms(sms.address, sms.body);
    if (!p) {
      if (isUnreadBankSms(sms.address, sms.body)) unread.push(sms);
      // Saved earlier by an older reader, but it is not a bank payment (e.g. a shop's cashback promo).
      const old = bySms.get(sms.id);
      if (reread && old?.source === 'sms') notMoney.push(old.id);
      continue;
    }
    const extra = { bank: p.bank, isCard: p.isCard, debitCard: p.debitCard, balance: p.balance, vpa: p.vpa, account: p.account };
    const known = bySms.get(sms.id);
    if (known) {
      // Re-read: fill in details, and fix the category if you have not chosen one yet.
      const fill = { ...extra, ...(!known.merchant && p.merchant ? { merchant: p.merchant } : {}) };
      enrich[known.id] = !known.reviewed && p.hint && !useMoney.getState().memory[normalizeMerchant(known.merchant)] ? { ...fill, category: p.hint } : fill;
      continue;
    }
    const candidate = { amount: p.amount, type: p.type, date: sms.date, ref: p.ref, smsId: sms.id };
    const dup = findDuplicate(all(), candidate);
    if (dup) {
      // Fill in what the SMS knows that a manual entry did not.
      if (dup.source === 'manual' && !dup.ref) {
        useMoney.getState().updateTx(dup.id, { ref: p.ref, merchant: dup.merchant ?? p.merchant, ...extra, smsId: sms.id });
      } else if (dup.balance == null && p.balance != null) {
        enrich[dup.id] = { ...enrich[dup.id], balance: p.balance };
      }
      continue;
    }
    const memory = useMoney.getState().memory;
    const category = guessCategory(p.merchant, p.type, memory, p.hint);
    added.push({
      id: newId(),
      amount: p.amount,
      type: p.type,
      category,
      method: p.method,
      merchant: p.merchant,
      note: '',
      date: sms.date,
      source: 'sms',
      // Known merchant: no need to ask again.
      reviewed: !!memory[normalizeMerchant(p.merchant)],
      ref: p.ref,
      smsId: sms.id,
      ...extra,
    });
  }
  const newest = Math.max(...inbox.map((m) => m.date));
  useMoney.getState().setLastSmsDate(Math.max(newest, st.lastSmsDate));
  if (Object.keys(enrich).length) useMoney.getState().enrichTxs(enrich);
  if (notMoney.length) useMoney.getState().removeTxs(notMoney);
  if (unread.length) useMoney.getState().addUnread(unread);
  if (added.length) {
    useMoney.getState().addMany(added);
    autoMarkBills(added);
  }
  refreshTransfers();

  // Tell the user about new expenses found in the background (not the first big import).
  const ids = new Set(added.map((t) => t.id));
  const fresh = useMoney.getState().txs.filter((t) => ids.has(t.id) && t.type === 'debit' && !t.transfer && now - t.date < 2 * 60 * 60_000);
  if (st.lastSmsDate && fresh.length && Platform.OS !== 'web') {
    const total = fresh.reduce((n, t) => n + t.amount, 0);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: fresh.length === 1 ? `Aysa · ${formatINR(fresh[0].amount)} spent` : `Aysa · ${fresh.length} new expenses`,
        body:
          fresh.length === 1
            ? `${fresh[0].merchant ?? 'Payment'} · ${fresh[0].category}. Tap to check the category.`
            : `${formatINR(total)} in total. Tap to check the categories.`,
        data: { tag: 'aysa-money' },
      },
      trigger: { channelId: MONEY_CHANNEL },
    });
  }
  await checkBudgets();
  return added.length;
}

/** Sends any budget alerts that have just been crossed. */
export async function checkBudgets(now = new Date()) {
  const { txs, budgets, alertsSent, markAlertsSent } = useMoney.getState();
  const alerts = budgetAlerts(txs, budgets, now, alertsSent);
  if (!alerts.length) return;
  markAlertsSent(alerts.map((a) => a.key));
  if (Platform.OS === 'web') return;
  for (const a of alerts) {
    await Notifications.scheduleNotificationAsync({
      content: { title: `Aysa · ${a.title}`, body: a.body, data: { tag: 'aysa-money' } },
      trigger: { channelId: MONEY_CHANNEL },
    });
  }
}

// ---------- Bills and lend/borrow reminders ----------

const BILL_TAG = 'aysa-bill';

/** Marks bills paid when a matching payment appears (from SMS or typed in). */
export function autoMarkBills(newTxs: Tx[]) {
  const { bills, markBillPaid } = useMoney.getState();
  for (const t of newTxs) {
    for (const b of bills) {
      if (b.active && matchesBill(b, t)) markBillPaid(b.id, periodKey(b, nextDue(b, new Date(t.date))), true);
    }
  }
}

/** One reminder per unpaid bill (N days before, 10 AM) and per lend/borrow due date. */
export async function rescheduleMoneyReminders(now = new Date()) {
  if (Platform.OS === 'web') return;
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    all.filter((n) => n.content.data?.tag === BILL_TAG).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  if ((await Notifications.getPermissionsAsync()).status !== 'granted') return;
  const { bills, debts } = useMoney.getState();
  const at10 = (d: Date) => {
    const x = new Date(d);
    x.setHours(10, 0, 0, 0);
    return x;
  };
  for (const b of bills.filter((x) => x.active)) {
    const due = nextDue(b, now);
    let when = at10(new Date(due.getTime() - b.remindDaysBefore * 86400000));
    if (when <= now) when = at10(due);
    if (when <= now) continue; // overdue: shown in the app instead
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `Aysa · ${b.name} ${daysUntil(due, when) === 0 ? 'due today' : `due ${due.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`}`,
        body: `${formatINR(b.amount)} · tap to mark it paid.`,
        data: { tag: BILL_TAG },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: MONEY_CHANNEL },
    });
  }
  for (const d of debts.filter((x) => !x.settled && x.due)) {
    const when = at10(new Date(d.due!));
    if (when <= now) continue;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: d.direction === 'lent' ? `Aysa · Ask ${d.person} for ${formatINR(d.amount)}` : `Aysa · Pay back ${d.person}`,
        body: d.direction === 'lent' ? `They said they'd return it today.${d.note ? ` (${d.note})` : ''}` : `${formatINR(d.amount)} is due today.${d.note ? ` (${d.note})` : ''}`,
        data: { tag: BILL_TAG },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: MONEY_CHANNEL },
    });
  }
}
