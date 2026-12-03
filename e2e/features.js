// Checks every feature added since version 1.3.0 by using the app like a person would, with pass/fail lines:
// Money day filter and daily list, Meals (what I ate, own meal times), fixing Sleep nights, filling in a missed Mood, Phone Day/Week filter, typed limits and focus lengths, the Today sky,
// Health sections, Sleep history, water snooze and the new settings.
// Run with the web dev server on port 8098:  npx expo start --web --port 8098   then   node e2e/features.js
// On the web there is no Android usage data, so the Phone checks use made-up screen time (see fakeUsage).
const path = require('path');
const fs = require('fs');
const OUT = path.join(__dirname, 'output');
fs.mkdirSync(OUT, { recursive: true });
const { chromium } = require('playwright');

const URL = 'http://localhost:8098';
const results = [];
const check = (name, ok, extra = '') => results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra && !ok ? '  (' + extra + ')' : ''}`);
const D = (s) => new Date(s).getTime();

// ---- Seed data -------------------------------------------------------------------------------------------
const tx = (i, o) => ({ id: 't' + i, amount: 100, type: 'debit', category: 'Other', method: 'upi', merchant: 'Shop ' + i, note: '', source: 'sms', reviewed: true, bank: 'SBI', account: '4799', date: D('2026-12-03T12:00:00'), ...o });
const money = {
  txs: [
    tx(1, { amount: 250, date: D('2026-12-03T12:00:00') }),
    tx(2, { amount: 90, date: D('2026-12-03T09:00:00') }),
    tx(3, { amount: 1200, date: D('2026-12-02T19:00:00') }),
    tx(4, { amount: 5000, type: 'credit', merchant: 'Acme Salary', category: 'Salary', date: D('2026-12-02T10:00:00') }),
    tx(5, { amount: 400, date: D('2026-12-01T10:00:00') }),
    tx(6, { amount: 700, date: D('2026-11-20T10:00:00') }), // last month: must not show in December
  ],
  unread: [],
  smsVersion: 4,
};
const settings = { name: 'Ajay', wakeTime: '07:00', sleepTime: '23:00', waterGoal: 8, glassMl: 250, waterInterval: 90, waterReminders: true, theme: 'light' };
const aysa = (extra = {}) => ({ onboarded: true, settings: { ...settings, ...(extra.settings || {}) }, water: [], ...extra, settings: { ...settings, ...(extra.settings || {}) } });

// Made-up screen time for the web: a stand-in for the Android usage module. Older than 8 days returns nothing,
// like a real phone.
function fakeUsage() {
  const DAY = 86400000;
  const APPS = [['com.whatsapp', 'WhatsApp', 0.3, 40], ['com.google.android.youtube', 'YouTube', 0.25, 12], ['com.instagram.android', 'Instagram', 0.18, 25], ['com.android.chrome', 'Chrome', 0.1, 18]];
  const perDay = (dayStart) => (3 + ((dayStart / DAY) % 5) * 0.6) * 3600000;
  const AysaUsage = {
    hasUsageAccess: () => true,
    isIgnoringBatteryOptimizations: () => true,
    getAppUsage: async (s, e) => {
      if (e < Date.now() - 8 * DAY) return [];
      let total = 0;
      let days = 0;
      for (let t = s; t < e; t += DAY) {
        const part = Math.min(1, (e - t) / DAY);
        total += perDay(Math.floor(t / DAY) * DAY) * part;
        days += part;
      }
      return APPS.map(([p, l, f, o]) => ({ packageName: p, label: l, totalMs: total * f, opens: Math.round(o * days), system: false }));
    },
    getScreenEvents: async (s, e) => {
      if (e < Date.now() - 8 * DAY) return [];
      const ev = [];
      for (let t = s + 600000; t < e; t += 1500000) ev.push({ t, type: 'unlock' });
      return ev;
    },
    getAppIcon: async () => null,
  };
  const AysaBlocker = { isServiceEnabled: () => true, openAccessibilitySettings() {}, openXiaomiPopupPermission: () => false, setRules() {}, unlocksUsedToday: () => 0 };
  globalThis.ExpoDomWebView = {};
  let real;
  Object.defineProperty(globalThis, 'expo', {
    configurable: true,
    get: () => {
      if (real) {
        if (!real.modules) real.modules = {};
        if (!real.modules.AysaUsage) Object.assign(real.modules, { AysaUsage, AysaBlocker });
      }
      return real;
    },
    set: (v) => {
      real = v;
    },
  });
}

// ---- Helpers ---------------------------------------------------------------------------------------------
async function open(b, { time = '2026-12-03T15:00:00', fake = false, store = {}, width = 360, scheme = 'light' } = {}) {
  const ctx = await b.newContext({ viewport: { width, height: 860 }, colorScheme: scheme });
  const p = await ctx.newPage();
  p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message.slice(0, 200)));
  if (fake) await p.addInitScript(fakeUsage);
  await p.clock.install({ time: new Date(time) });
  await p.goto(URL + '/', { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.evaluate((s) => {
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify({ state: v, version: 1 }));
  }, store);
  return p;
}
const settle = async (p, ms = 1500) => {
  await p.clock.runFor(ms);
  await p.waitForTimeout(500);
};
const go = async (p, route) => {
  await p.goto(URL + route, { waitUntil: 'domcontentloaded' });
  await settle(p, 3000);
};
const text = (p) => p.locator('body').innerText();
const pick = async (p, dropdownLabel, option) => {
  await p.getByRole('button', { name: new RegExp(`^${dropdownLabel}`) }).first().click();
  await settle(p, 800);
  await p.getByText(option, { exact: true }).last().click();
  await settle(p, 1000);
};
const disabled = async (loc) => (await loc.getAttribute('aria-disabled')) === 'true';

(async () => {
  const b = await chromium.launch();
  try {
    // ======================= MONEY: day filter and list split by day =======================
    {
      const p = await open(b, { store: { 'aysa-v1': aysa(), 'aysa-money-v1': money } });
      await go(p, '/money');
      let t = await text(p);
      check('Money: the old day-by-day calendar is gone', !t.includes('Day by day'));
      check('Money: Month view has a Day filter set to “All days of the month”', t.includes('All days of the month'));
      check('Money: list has a “Today” heading with the day’s total', /Today\s*₹340 spent/.test(t), t.match(/Today[^\n]*\n?[^\n]*/)?.[0]);
      check('Money: “Yesterday” heading shows spent and money in', /Yesterday\s*₹1,200 spent · \+₹5,000/.test(t));
      check('Money: last month’s payment is not in December', !t.includes('To Shop 6'));
      check('Money: an older day in the month gets its own heading', /Tue, Dec 1\s*₹400 spent|Tue, 1 Dec\s*₹400 spent/.test(t));

      await p.getByRole('button', { name: /^Day/ }).first().click();
      await settle(p, 800);
      const sheet = await text(p);
      check('Money: Day filter lists Today with its spend and payment count', sheet.includes('₹340 spent · 2 payments'));
      check('Money: Day filter lists Yesterday with “1 payment”', sheet.includes('₹1,200 spent · 1 payment'));
      check('Money: Day filter has no days still to come', !/Fri, Dec 4|Dec 4|4 Dec/.test(sheet));
      await p.getByText('Yesterday', { exact: true }).last().click();
      await settle(p, 1000);
      t = await text(p);
      check('Money: picking Yesterday shows only yesterday’s payments', t.includes('To Shop 3') && t.includes('From Acme Salary') && !t.includes('To Shop 1'));
      check('Money: the list title names the picked day', /Transactions · (Dec 2|2 Dec)/.test(t));
      check('Money: day headings are hidden when one day is picked', !/Yesterday\s*₹1,200 spent/.test(t));
      await p.getByRole('button', { name: 'Show the whole month' }).click();
      await settle(p, 800);
      t = await text(p);
      check('Money: “Whole month ✕” brings every day back', t.includes('To Shop 1') && t.includes('To Shop 3'));

      await pick(p, 'Show', 'Week');
      t = await text(p);
      check('Money: Week view has “All days of the week”', t.includes('All days of the week'));
      check('Money: Week view label is a date span', /–/.test(t));
      await p.getByRole('button', { name: /^Day/ }).first().click();
      await settle(p, 800);
      check('Money: Day filter says “Nothing spent” for a quiet day (Mon 30 Nov)', (await text(p)).includes('Nothing spent'));
      await p.keyboard.press('Escape');
      await settle(p, 800);

      await pick(p, 'Show', 'Day');
      t = await text(p);
      check('Money: Day view has no Day filter and no day headings', !t.includes('All days of the') && !/Today\s*₹340 spent/.test(t));
      check('Money: next-day arrow is off on today', await disabled(p.getByRole('button', { name: 'Next day' })));
      await p.getByRole('button', { name: 'Previous day' }).click();
      await settle(p, 800);
      t = await text(p);
      check('Money: previous-day arrow goes to Yesterday', t.includes('Yesterday') && t.includes('To Shop 3') && !t.includes('To Shop 1'));
      check('Money: next-day arrow works again after going back', !(await disabled(p.getByRole('button', { name: 'Next day' }))));
      check('Money: no page errors', p.errs.length === 0, p.errs.join(' | '));
      await p.screenshot({ path: path.join(OUT, 'features_money.png'), fullPage: true });
      await p.context().close();
    }

    // ======================= PHONE: Day / Week filter =======================
    {
      const p = await open(b, { fake: true, time: '2026-12-03T18:00:00', store: { 'aysa-v1': aysa() } });
      await go(p, '/phone');
      let t = await text(p);
      check('Phone: Show filter starts on Day, label “Today”', /Show\s*Day/.test(t) && t.includes('Today'));
      check('Phone: today is compared with yesterday by this time', t.includes('yesterday by this time') || t.includes('About the same as yesterday by this time'));
      check('Phone: apps list shows usage', t.includes('WhatsApp') && t.includes('Opened'));
      check('Phone: next-day arrow is off on today', await disabled(p.getByRole('button', { name: 'Next day' })));
      await p.getByRole('button', { name: 'Previous day' }).click();
      await settle(p);
      t = await text(p);
      check('Phone: previous-day arrow shows Yesterday', t.includes('Yesterday'));
      check('Phone: a finished day is compared with the whole day before', t.includes('the day before'));
      await pick(p, 'Show', 'Week');
      t = await text(p);
      check('Phone: Week view shows a date span', /Nov 30 – Dec 6|30 Nov – 6 Dec/.test(t), t.slice(0, 200));
      check('Phone: this week is compared with last week by this time', t.includes('last week by this time'));
      for (let i = 0; i < 3; i++) {
        await p.getByRole('button', { name: 'Previous week' }).click();
        await settle(p, 800);
      }
      t = await text(p);
      check('Phone: a week too far back explains Android keeps about a week', t.includes('Android keeps app use for about a week'));
      // The chart boxes: nothing cut off (text fits its box).
      const cut = await p.evaluate(() =>
        [...document.querySelectorAll('div')]
          .filter((e) => e.children.length === 0 && /^\d+h( \d+m)?$|^\d+m$/.test(e.textContent.trim()))
          .filter((e) => e.scrollWidth > e.clientWidth + 1)
          .map((e) => e.textContent),
      );
      check('Phone: chart numbers fit their boxes', cut.length === 0, cut.join(', '));
      check('Phone: no page errors', p.errs.length === 0, p.errs.join(' | '));

      // ---- Limits: type the daily limit
      await p.getByText('Limits', { exact: true }).click();
      await settle(p);
      await p.getByRole('switch').first().click();
      await settle(p);
      await p.getByText('Gentle', { exact: true }).nth(1).click();
      await settle(p, 800);
      const value = () => p.getByRole('button', { name: /YouTube limit: .*Tap to choose/ });
      check('Limits: Daily limit still has − and + buttons', (await p.getByRole('button', { name: 'Decrease YouTube limit' }).count()) === 1 && (await p.getByRole('button', { name: 'Increase YouTube limit' }).count()) === 1);
      await p.getByRole('button', { name: 'Increase YouTube limit' }).click();
      await settle(p, 500);
      check('Limits: + adds 15 minutes', (await value().getAttribute('aria-label')).includes('1h 15m'), await value().getAttribute('aria-label'));
      await value().click();
      await settle(p, 800);
      check('Limits: tapping the number opens a box to type it', (await text(p)).includes('Daily limit for YouTube'));
      await p.keyboard.type('45');
      await p.getByRole('button', { name: 'Save' }).click();
      await settle(p, 800);
      check('Limits: a typed limit is saved (45 min)', (await value().getAttribute('aria-label')).includes('45 min'));
      await value().click();
      await settle(p, 800);
      await p.keyboard.type('900');
      await p.getByRole('button', { name: 'Save' }).click();
      await settle(p, 800);
      check('Limits: more than 10 hours is refused with a message', (await text(p)).includes('Pick between 1 and 600'));
      await p.getByRole('button', { name: 'Cancel' }).click();
      await settle(p, 800);
      check('Limits: Cancel keeps the old limit', (await value().getAttribute('aria-label')).includes('45 min'));
      await p.getByRole('button', { name: 'Decrease YouTube limit' }).click();
      await settle(p, 500);
      check('Limits: − takes off 15 minutes', (await value().getAttribute('aria-label')).includes('30 min'));
      check('Limits: no page errors', p.errs.length === 0, p.errs.join(' | '));
      await p.context().close();
    }

    // ======================= PLAN: typed focus and break lengths =======================
    {
      const p = await open(b, { store: { 'aysa-v1': aysa() } });
      await go(p, '/plan');
      await p.getByRole('tab', { name: 'Focus' }).click();
      await settle(p, 800);
      await p.getByRole('button', { name: /focus minutes: .*Tap to choose/ }).click();
      await settle(p, 800);
      await p.keyboard.type('40');
      await p.getByRole('button', { name: 'Save' }).click();
      await settle(p, 800);
      check('Focus: a typed focus length is saved (40 min)', (await p.getByRole('button', { name: /focus minutes: .*Tap to choose/ }).getAttribute('aria-label')).includes('40 min'));
      await p.getByRole('button', { name: /break minutes: .*Tap to choose/ }).click();
      await settle(p, 800);
      await p.keyboard.type('7');
      await p.getByRole('button', { name: 'Save' }).click();
      await settle(p, 800);
      check('Focus: a typed break length is saved (7 min)', (await p.getByRole('button', { name: /break minutes: .*Tap to choose/ }).getAttribute('aria-label')).includes('7 min'));
      check('Focus: no page errors', p.errs.length === 0, p.errs.join(' | '));
      await p.context().close();
    }

    // ======================= TODAY: the sky through the day =======================
    for (const [phase, time, greeting] of [
      ['dawn', '07:30', 'Good morning'],
      ['day', '14:24', 'Good afternoon'],
      ['dusk', '22:30', 'Good evening'],
      ['night', '02:00', 'Good night'],
    ]) {
      const p = await open(b, { time: `2026-12-03T${time}:00`, store: { 'aysa-v1': aysa() }, width: 360 });
      await go(p, '/');
      const t = await text(p);
      // The header card: the drawings (sky, sun or moon, mountains, clouds) sit in the top 320 px, full card width.
      const info = await p.evaluate((g) => {
        const head = [...document.querySelectorAll('div')].find((e) => e.children.length === 0 && e.textContent.startsWith(g));
        const wide = [...document.querySelectorAll('svg')].filter((e) => {
          const r = e.getBoundingClientRect();
          return r.top < 320 && r.width > 300 && r.height > 200;
        });
        const card = wide[0]?.getBoundingClientRect();
        const lines = [...(head?.parentElement?.parentElement?.querySelectorAll('div') ?? [])].filter((e) => e.children.length === 0 && e.textContent.trim());
        return { svgs: wide.length, textBottom: Math.max(...lines.map((e) => e.getBoundingClientRect().bottom)), cardBottom: card ? card.bottom : 0 };
      }, greeting);
      check(`Sky (${phase}): greeting shows`, t.includes(`${greeting}, Ajay`));
      check(`Sky (${phase}): the landscape is drawn`, info.svgs >= 2, `svgs=${info.svgs}`);
      check(`Sky (${phase}): text stays above the hills`, info.textBottom < info.cardBottom - 60, `text ${Math.round(info.textBottom)} card ${Math.round(info.cardBottom)}`);
      check(`Sky (${phase}): no page errors`, p.errs.length === 0, p.errs.join(' | '));
      await p.screenshot({ path: path.join(OUT, `features_sky_${phase}.png`) });
      await p.context().close();
    }

    // ======================= HEALTH: sections, sleep, water snooze =======================
    {
      const p = await open(b, { store: { 'aysa-v1': aysa() } });
      await go(p, '/health');
      // Section tabs only (the bottom bar's Today/Health/Plan/Phone/Money are tabs too).
      const tabs = async () => (await p.getByRole('tab').allInnerTexts()).map((x) => x.trim().replace(/\u00a0/g, '')).filter((x) => !['Today', 'Health', 'Plan', 'Phone', 'Money'].includes(x));
      check('Health: starts with the usual 6 sections', (await tabs()).length === 6, (await tabs()).join(','));
      check('Health: water card has snooze buttons', (await p.getByRole('button', { name: /Snooze water reminders for 30 min/ }).count()) === 1);
      await p.getByRole('button', { name: /Snooze water reminders for 30 min/ }).click();
      await settle(p, 800);
      check('Health: snoozing water shows “Resume reminders”', (await text(p)).includes('Resume reminders'));
      await p.clock.fastForward(31 * 60_000);
      await settle(p, 500);
      await p.waitForTimeout(600);
      check('Health: the snooze ends by itself after 30 minutes', !(await text(p)).includes('Resume reminders'));

      await p.getByRole('button', { name: 'Customise Health sections' }).click();
      await settle(p);
      check('Sections: page opens', (await text(p)).includes('Health sections'));
      await p.getByRole('button', { name: 'Hide Doctor' }).click();
      await settle(p, 500);
      await p.getByRole('button', { name: /^Add Sleep/ }).click();
      await settle(p, 500);
      await p.getByRole('button', { name: 'Move Sleep up' }).click();
      await settle(p, 500);
      check('Sections: Reset appears once changed', (await text(p)).includes('Reset to the usual sections'));
      await p.getByRole('button', { name: 'Close' }).click();
      await settle(p);
      let names = await tabs();
      check('Sections: Doctor is hidden from Health', !names.some((n) => n.startsWith('Doctor')), names.join(','));
      check('Sections: Sleep is added, moved up one place', names.indexOf('Sleep') === names.length - 2, names.join(','));
      await p.getByRole('tab', { name: 'Sleep' }).click();
      await settle(p);
      check('Sections: the Sleep section opens', /Sleep|night/i.test(await text(p)));

      await go(p, '/health-sections');
      await p.getByRole('button', { name: 'Reset to the usual sections' }).click();
      await settle(p, 500);
      await p.getByRole('button', { name: 'Close' }).click().catch(() => {});
      await go(p, '/health');
      names = await tabs();
      check('Sections: Reset brings the usual sections back', names.length === 6 && names.some((n) => n.startsWith('Doctor')), names.join(','));

      await go(p, '/sleep');
      check('Sleep page: opens', (await text(p)).includes('Sleep'));
      check('Health/Sleep: no page errors', p.errs.length === 0, p.errs.join(' | '));
      await p.context().close();
    }

    // ======================= MEALS: what I ate, and my own meal times =======================
    {
      // Saved data from before this feature (no own meals, no food list), like the phone has after updating.
      const oldHealth = {
        meals: { enabled: true, times: { breakfast: '08:30', lunch: '13:30', dinner: '20:30' } },
        mealLog: {},
        foodLog: { '2026-12-02': [{ id: 'y1', at: D('2026-12-02T20:40:00'), meal: 'dinner', text: 'Rice, rajma, salad' }] },
      };
      const p = await open(b, { time: '2026-12-03T13:40:00', store: { 'aysa-v1': aysa(), 'aysa-health-v1': oldHealth } });
      await go(p, '/health');
      await p.getByRole('tab', { name: 'Meals' }).click();
      await settle(p, 800);
      // A ticked box has the tick mark drawn inside it.
      const lunchTicked = async () => (await p.getByRole('checkbox', { name: 'Lunch eaten' }).locator('svg').count()) === 1;
      let t = await text(p);
      check('Meals: opens fine with data saved before this update', t.includes('What did you eat?') && t.includes('Breakfast') && t.includes('Dinner'));
      check('Meals: earlier days show what you ate (Yesterday)', /YESTERDAY[\s\S]*Rice, rajma, salad/.test(t));
      check('Meals: Lunch is not ticked before you add anything', !(await lunchTicked()));
      check('Meals: Add is off until you type something', await disabled(p.getByRole('button', { name: 'Add', exact: true })));
      check('Meals: at 1:40 PM the Lunch chip is picked for you', (await p.getByRole('button', { name: 'Lunch', exact: true }).first().getAttribute('aria-selected').catch(() => null)) !== 'false');
      await p.getByLabel('What did you eat').fill('  2 roti,   dal, salad ');
      await p.getByRole('button', { name: 'Add', exact: true }).click();
      await settle(p, 600);
      t = await text(p);
      check('Meals: what you ate appears under Today, tidied', /TODAY\s*2 roti, dal, salad\s*Lunch · 1:40/.test(t), t.slice(t.indexOf('TODAY'), t.indexOf('TODAY') + 60));
      check('Meals: the text box is cleared after adding', (await p.getByLabel('What did you eat').inputValue()) === '');
      check('Meals: adding food ticks that meal', await lunchTicked());
      await p.getByLabel('What did you eat').fill('Green tea');
      await p.getByLabel('What did you eat').press('Enter');
      await settle(p, 600);
      check('Meals: pressing Enter on the keyboard adds it too', (await text(p)).includes('Green tea'));

      await p.getByRole('button', { name: 'Add a meal time' }).click();
      await settle(p, 600);
      await p.getByRole('button', { name: 'Save', exact: true }).click();
      await settle(p, 400);
      check('Meals: a meal time needs a name', (await text(p)).includes('Give the meal a name'));
      await p.getByLabel('Meal name').fill('lunch');
      await p.getByRole('button', { name: 'Save', exact: true }).click();
      await settle(p, 400);
      check('Meals: the same name twice is refused', (await text(p)).includes('You already have lunch'));
      await p.getByLabel('Meal name').fill('Evening tea');
      await p.getByRole('button', { name: 'Increase new meal time' }).click();
      await settle(p, 300);
      await p.getByRole('button', { name: 'Save', exact: true }).click();
      await settle(p, 600);
      t = await text(p);
      const order = ['Breakfast', 'Lunch', 'Evening tea', 'Dinner'].map((x) => t.lastIndexOf(x));
      check('Meals: your own meal is added in time order (after Lunch, before Dinner)', order.every((v, i) => i === 0 || v > order[i - 1]), order.join(','));
      check('Meals: your own meal has its time (5:30 PM)', (await p.getByRole('button', { name: /Evening tea time: 5:30 PM/ }).count()) === 1);
      check('Meals: your own meal can be ticked', (await p.getByRole('checkbox', { name: 'Evening tea eaten' }).count()) === 1);
      check('Meals: your own meal can be picked when adding food', (await p.getByText('Evening tea', { exact: true }).count()) >= 2);

      await go(p, '/health');
      await p.getByRole('tab', { name: 'Meals' }).click();
      await settle(p, 800);
      t = await text(p);
      check('Meals: food and your own meal are still there after reopening', t.includes('2 roti, dal, salad') && t.includes('Evening tea'));

      await p.getByRole('button', { name: 'Delete Green tea' }).click();
      await settle(p, 400);
      check('Meals: deleting an entry removes it', !(await text(p)).includes('Green tea'));
      await p.getByRole('button', { name: 'Remove Evening tea' }).click();
      await settle(p, 400);
      check('Meals: removing your own meal takes it off the list', (await p.getByRole('checkbox', { name: 'Evening tea eaten' }).count()) === 0);
      check('Meals: no page errors', p.errs.length === 0, p.errs.join(' | '));
      await p.screenshot({ path: path.join(OUT, 'features_meals.png'), fullPage: true });
      await p.context().close();
    }

    // ======================= SLEEP: add a missed night, fix or delete a night =======================
    {
      const night = (bed, wake, confirmed = true) => ({ start: D(bed), end: D(wake), confirmed, source: 'guess' });
      const sleep = {
        '2026-12-03': night('2026-12-02T23:10:00', '2026-12-03T06:50:00'),
        '2026-12-01': night('2026-11-30T23:30:00', '2026-12-01T07:00:00', false),
        '2026-11-30': night('2026-11-29T22:45:00', '2026-11-30T06:30:00'),
      };
      const p = await open(b, { store: { 'aysa-v1': aysa({ sleep }) } });
      await go(p, '/sleep');
      let t = await text(p);
      check('Sleep: page says you can tap a night to fix it', t.includes('Tap a night to fix its times or delete it'));
      check('Sleep: starts with 3 nights', t.includes('3 nights'));
      await p.getByRole('button', { name: 'Add a missed night' }).click();
      await settle(p, 600);
      t = await text(p);
      check('Sleep: adding picks the most recent missed night (woke up Wed 2 Dec)', /Woke up on\s*(Wed, Dec 2|Wed, 2 Dec)/.test(t));
      check('Sleep: a new night starts at your usual times', (await p.getByRole('button', { name: /^bedtime: 11:00 PM/ }).count()) === 1 && (await p.getByRole('button', { name: /^woke up: 7:00 AM/ }).count()) === 1);
      check('Sleep: shows how long the night is', t.includes('of sleep'));
      await p.getByRole('button', { name: 'Save', exact: true }).click();
      await settle(p, 600);
      t = await text(p);
      check('Sleep: the missed night is added', t.includes('4 nights') && (await p.getByRole('button', { name: /^(Wed, Dec 2|Wed, 2 Dec):/ }).count()) === 1);

      await p.getByRole('button', { name: /^(Mon, Nov 30|Mon, 30 Nov):/ }).click();
      await settle(p, 600);
      check('Sleep: tapping a night opens its times', (await text(p)).includes('Night before'));
      await p.getByRole('button', { name: 'Increase bedtime' }).click();
      await p.getByRole('button', { name: 'Increase woke up' }).click();
      await settle(p, 300);
      await p.getByRole('button', { name: 'Save', exact: true }).click();
      await settle(p, 600);
      check('Sleep: a fixed night keeps the new times (11:00 PM → 6:45 AM)', (await p.getByRole('button', { name: /^(Mon, Nov 30|Mon, 30 Nov):.*11:00 PM to 6:45 AM/ }).count()) === 1);

      await p.getByRole('button', { name: /^(Tue, Dec 1|Tue, 1 Dec):/ }).click();
      await settle(p, 600);
      check('Sleep: a guessed night can be deleted', (await p.getByRole('button', { name: 'Delete', exact: true }).count()) === 1);
      await p.getByRole('button', { name: 'Delete', exact: true }).click();
      await settle(p, 600);
      t = await text(p);
      check('Sleep: deleting removes the night', t.includes('3 nights') && (await p.getByRole('button', { name: /^(Tue, Dec 1|Tue, 1 Dec):/ }).count()) === 0);

      await p.getByRole('button', { name: /^(Thu, Dec 3|Thu, 3 Dec):/ }).click();
      await settle(p, 600);
      check('Sleep: last night can be fixed but not deleted (it would be guessed again)', (await p.getByRole('button', { name: 'Delete', exact: true }).count()) === 0 && (await text(p)).includes('Night before'));
      await p.getByRole('button', { name: 'Cancel', exact: true }).click();
      await settle(p, 400);
      check('Sleep: Cancel closes without changes', !(await text(p)).includes('Night before'));

      await go(p, '/sleep');
      check('Sleep: changes are kept after reopening', (await text(p)).includes('3 nights') && (await p.getByRole('button', { name: /^(Wed, Dec 2|Wed, 2 Dec):/ }).count()) === 1);
      check('Sleep: no page errors', p.errs.length === 0, p.errs.join(' | '));
      await p.screenshot({ path: path.join(OUT, 'features_sleep.png'), fullPage: true });
      await p.context().close();
    }

    // ======================= MOOD: fill in a day you forgot =======================
    {
      const p = await open(b, { store: { 'aysa-v1': aysa() } });
      await go(p, '/plan');
      await p.getByRole('tab', { name: 'Mood' }).click();
      await settle(p, 800);
      check('Mood: asks about today first', (await text(p)).includes('How are you feeling today?'));
      await p.getByRole('button', { name: 'Wednesday: not filled in' }).click();
      await settle(p, 500);
      check('Mood: tapping yesterday asks about yesterday', (await text(p)).includes('How did you feel yesterday?'));
      await p.getByRole('radio', { name: 'Good' }).click();
      await settle(p, 500);
      check('Mood: yesterday’s mood is saved on yesterday', (await p.getByRole('button', { name: 'Wednesday: Good' }).count()) === 1);
      check('Mood: today is left as it was', (await p.getByRole('button', { name: 'Today: not filled in' }).count()) === 1);
      await p.getByRole('button', { name: 'Monday: not filled in' }).click();
      await settle(p, 500);
      check('Mood: an older day says its name', (await text(p)).includes('How did you feel on Monday?'));
      await p.getByRole('button', { name: 'Today: not filled in' }).click();
      await settle(p, 500);
      await p.getByRole('radio', { name: 'Great' }).click();
      await settle(p, 500);
      check('Mood: back on today, today’s mood saves on today', (await p.getByRole('button', { name: 'Today: Great' }).count()) === 1 && (await p.getByRole('button', { name: 'Wednesday: Good' }).count()) === 1);
      check('Mood: no page errors', p.errs.length === 0, p.errs.join(' | '));
      await p.context().close();
    }

    // ======================= SETTINGS: new switches =======================
    {
      const p = await open(b, { store: { 'aysa-v1': aysa() } });
      await go(p, '/settings');
      const weekly = p.getByRole('switch', { name: 'Weekly summary' });
      check('Settings: Weekly summary switch is there', (await weekly.count()) === 1);
      const before = await weekly.isChecked();
      await weekly.click();
      await settle(p, 500);
      check('Settings: Weekly summary switch turns on and off', (await weekly.isChecked()) !== before);
      await go(p, '/settings');
      check('Settings: Weekly summary choice is kept after reopening', (await p.getByRole('switch', { name: 'Weekly summary' }).isChecked()) !== before);
      check('Settings: no page errors', p.errs.length === 0, p.errs.join(' | '));
      await p.context().close();
    }
  } catch (e) {
    results.push('FAIL  stopped early: ' + e.message.split('\n')[0]);
  }
  await b.close();
  console.log(results.join('\n'));
  const failed = results.filter((r) => r.startsWith('FAIL')).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
