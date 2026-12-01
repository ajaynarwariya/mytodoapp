import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { AysaSms } from '../../../modules/aysa-usage/sms';
import { budgetAlerts, findDuplicate, formatINR, guessCategory, normalizeMerchant, type Tx } from './money';
import { parseBankSms } from './parseSms';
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

/**
 * Reads new bank SMS and adds them as transactions (category guessed, waiting for review).
 * Returns how many were added. Safe to call often.
 */
export async function importBankSms(now = Date.now()): Promise<number> {
  const st = useMoney.getState();
  if (!st.smsAutoAdd || !AysaSms.hasPermission()) return 0;
  const since = st.lastSmsDate || now - FIRST_IMPORT_DAYS * 24 * 60 * 60_000;
  const inbox = await AysaSms.readInbox(since, 1000);
  if (!inbox.length) return 0;

  const added: Tx[] = [];
  const all = () => [...useMoney.getState().txs, ...added];
  for (const sms of inbox) {
    const p = parseBankSms(sms.address, sms.body);
    if (!p) continue;
    const candidate = { amount: p.amount, type: p.type, date: sms.date, ref: p.ref, smsId: sms.id };
    const dup = findDuplicate(all(), candidate);
    if (dup) {
      // Fill in what the SMS knows that a manual entry did not.
      if (dup.source === 'manual' && !dup.ref) {
        useMoney.getState().updateTx(dup.id, { ref: p.ref, merchant: dup.merchant ?? p.merchant, account: p.account, smsId: sms.id });
      }
      continue;
    }
    const memory = useMoney.getState().memory;
    const category = guessCategory(p.merchant, p.type, memory);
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
      account: p.account,
      smsId: sms.id,
    });
  }
  const newest = Math.max(...inbox.map((m) => m.date));
  useMoney.getState().setLastSmsDate(newest);
  if (added.length) useMoney.getState().addMany(added);

  // Tell the user about new expenses found in the background (not the first big import).
  const fresh = added.filter((t) => t.type === 'debit' && now - t.date < 2 * 60 * 60_000);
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
