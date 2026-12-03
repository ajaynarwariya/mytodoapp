// Opens every screen in light and dark mode and reports crashes, text covered by other text or cards, and anything running off the screen edge.
// Run with the web dev server on port 8098:  npx expo start --web --port 8098   then   node e2e/screens.js
// Screenshots go to e2e/output (not committed).
const path = require('path');
const fs = require('fs');
const OUT = path.join(__dirname, 'output');
fs.mkdirSync(OUT, { recursive: true });
const { chromium } = require('playwright');
// Sections inside a screen, opened by tapping their tab.
const SECTIONS = [
  ['/health', 'Medicine'], ['/health', 'Meals'], ['/health', 'Steps'], ['/health', 'Weight'], ['/health', 'Doctor'],
  ['/plan', 'Habits'], ['/plan', 'Focus'], ['/plan', 'Mood'],
  ['/money', 'Bills'], ['/money', 'Goals'], ['/money', 'Lend'],
];
// Screen widths to check: a small phone and a common one. Override with WIDTHS=360,412.
const WIDTHS = (process.env.WIDTHS || '400').split(',').map(Number);
const ROUTES = [
  '/sleep',
  '/health-sections','/', '/health', '/plan', '/phone', '/money', '/settings', '/setup', '/report', '/calendar', '/backup', '/accounts', '/budget', '/money-add', '/task-edit', '/plan-edit', '/health-edit', '/breathe'];
const D = (s) => new Date(s).getTime();
const tx = (i, o) => ({ id: 't' + i, amount: 100, type: 'debit', category: 'Other', method: 'upi', merchant: null, note: '', source: 'sms', reviewed: false, smsId: 's' + i, date: D('2026-12-02T12:00:00'), ...o });
const money = { txs: [
  tx(1, { amount: 5000, bank: 'Canara', account: '373', method: 'netbanking', balance: 12000 }),
  tx(2, { amount: 500, bank: 'SBI', account: '4799', merchant: 'Suraj Kumar Shar', balance: 30001 }),
  tx(3, { amount: 282, bank: 'Kotak', account: '8548', merchant: 'Green Fresh Vegetables', category: 'Groceries', reviewed: true, balance: 600 }),
  tx(4, { amount: 2000, type: 'credit', bank: 'Kotak', account: '8548', merchant: 'Priya Sharma', category: 'Other income', vpa: 'priya@okaxis' }),
  tx(5, { amount: 3000, bank: 'Canara', account: '7657', isCard: true, merchant: 'Amazon', category: 'Shopping', reviewed: true }),
  tx(6, { amount: 3000, bank: 'Canara', account: '373', merchant: 'Cred', category: 'Card bill', reviewed: true }),
  tx(7, { amount: 5000, bank: 'SBI', account: '4799', merchant: 'Zerodha', category: 'Investment', reviewed: true, date: D('2026-11-20T12:00:00') }),
  tx(8, { amount: 60000, type: 'credit', bank: 'SBI', account: '4799', merchant: 'Acme Private Ltd', category: 'Salary', reviewed: true, date: D('2026-11-01T10:00:00') }),
], unread: [{ id: 'u1', address: 'AD-XYZBNK', body: 'Amount INR 500 moved via IMPS on A/c XX1234', date: D('2026-12-01T10:00:00') }], smsVersion: 4, lastSmsDate: D('2026-12-02T13:00:00'), budgets: { monthly: 20000, categories: { Groceries: 3000 } } };
const NOW = D('2026-12-02T14:00:00');
const water = Array.from({ length: 40 }, (_, i) => NOW - Math.floor(i / 5) * 86400000 - (i % 5) * 3600000);
const task = (id, title, o) => ({ id, title, notes: '', priority: 'medium', area: 'personal', due: null, done: false, doneAt: null, createdAt: NOW, ...o });
const plan = {
  tasks: [
    task('a', 'Pay electricity bill before the due date this week', { priority: 'high', remindAt: '18:00', remindHow: 'alarm', notes: 'Use the Canara card' }),
    task('b', 'Call the bank', { area: 'work', remindAt: '16:30', remindHow: 'notify' }),
    task('c', 'Buy groceries', { priority: 'low', icon: 'gift', color: 'pink' }),
    task('d', 'Prepare presentation', { area: 'work', due: '2026-12-04' }),
    task('e', 'Done thing', { done: true, doneAt: NOW - 3600000 }),
  ],
  habits: [{ id: 'h1', name: 'Read 10 pages', createdAt: NOW, done: ['2026-12-01', '2026-11-30'] }, { id: 'h2', name: 'Morning walk', createdAt: NOW, done: [] }],
};
// About 75 nights of sleep (a few missing), bedtimes around 23:00-00:40.
const sleep = {};
for (let i = 0; i < 75; i++) {
  if (i % 9 === 4) continue;
  const morning = new Date(NOW - i * 86400000);
  morning.setHours(0, 0, 0, 0);
  const key = `${morning.getFullYear()}-${String(morning.getMonth() + 1).padStart(2, '0')}-${String(morning.getDate()).padStart(2, '0')}`;
  const bed = morning.getTime() - 60 * 60000 + ((i * 37) % 100) * 60000;
  const wake = morning.getTime() + (6 * 60 + ((i * 53) % 110)) * 60000;
  sleep[key] = { start: bed, end: wake, confirmed: i % 3 !== 0, source: 'guess' };
}
const aysa = { onboarded: true, sleep, settings: { name: 'Ajay', wakeTime: '07:00', sleepTime: '23:00', waterGoal: 8, glassMl: 250, waterInterval: 90, waterReminders: true, bedtimeReminder: true, eyeRest: true, eyeRestMin: 30, theme: 'system', appLock: false }, water };

function overlaps() {
  // The "collapsed UI" bug: text covered by other text, or by a card/box drawn after it.
  const all = [...document.querySelectorAll('div,span')];
  const order = new Map(all.map((e, i) => [e, i]));
  const shown = (e) => { const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05 && cs.display !== 'none'; };
  // The part of an element still visible inside the lists it scrolls in (text scrolled out of view doesn't count).
  const inView = (e) => {
    const r = e.getBoundingClientRect();
    let [l, t, rt, b] = [r.left, r.top, r.right, r.bottom];
    for (let a = e.parentElement; a; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.overflowY === 'visible' && cs.overflowX === 'visible') continue;
      const q = a.getBoundingClientRect();
      [l, t, rt, b] = [Math.max(l, q.left), Math.max(t, q.top), Math.min(rt, q.right), Math.min(b, q.bottom)];
    }
    return { left: l, top: t, right: rt, bottom: b, width: Math.max(0, rt - l), height: Math.max(0, b - t) };
  };
  const texts = all.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1) && shown(e))
    .map((e) => ({ e, r: inView(e), t: e.textContent.trim().slice(0, 30) })).filter((x) => x.r.width > 2 && x.r.height > 2);
  const boxes = all.filter((e) => {
    const cs = getComputedStyle(e);
    const bg = cs.backgroundColor && !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor);
    return (bg || parseFloat(cs.borderTopWidth) > 0) && shown(e) && cs.pointerEvents !== 'none';
  }).map((e) => ({ e, r: e.getBoundingClientRect(), t: (e.textContent || '').trim().slice(0, 30) }))
    .filter((x) => x.r.width > 8 && x.r.height > 8 && !/^TodayHealthPlanPhoneMoney/.test(x.t)); // the bottom tab bar floats over scrolling content by design
  const hit = (a, b) => {
    const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    return w > 3 && h > 3 ? (w * h) / (a.width * a.height) : 0;
  };
  const out = [];
  for (const t of texts) {
    for (const o of texts) if (o !== t && !t.e.contains(o.e) && !o.e.contains(t.e) && order.get(o.e) > order.get(t.e) && hit(t.r, o.r) > 0.25) out.push(`text "${t.t}" under text "${o.t}"`);
    for (const bx of boxes) if (!bx.e.contains(t.e) && !t.e.contains(bx.e) && order.get(bx.e) > order.get(t.e) && hit(t.r, bx.r) > 0.25) out.push(`text "${t.t}" covered by box "${bx.t}"`);
  }
  // Anything running off the right edge of the screen.
  const vw = document.documentElement.clientWidth;
  for (const x of all) {
    const r = x.getBoundingClientRect();
    const clipped = (() => { for (let p = x; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') return p.getBoundingClientRect().right <= vw + 2; } return false; })();
    if (r.width > 0 && r.right > vw + 2 && shown(x) && !clipped) {
      out.push(`off screen edge: "${(x.textContent || x.tagName).trim().slice(0, 30)}" (${Math.round(r.right)}px > ${vw}px)`);
      break;
    }
  }
  if (window.scrollX > 0) out.push(`page scrolled sideways by ${window.scrollX}px`);
  return [...new Set(out)].slice(0, 6);
}
(async () => {
  const b = await chromium.launch();
  const report = [];
  for (const width of WIDTHS) for (const scheme of ['light', 'dark']) {
    const ctx = await b.newContext({ viewport: { width, height: 860 }, colorScheme: scheme });
    const p = await ctx.newPage();
    await p.clock.install({ time: new Date('2026-12-02T14:00:00') });
    let errs = [];
    p.on('pageerror', (e) => errs.push('PAGE: ' + e.message.slice(0, 160)));
    p.on('console', async (m) => {
      if (m.type() !== 'error') return;
      let t = m.text();
      try { const a = await Promise.all(m.args().map((x) => x.jsonValue())); let i = 1; t = String(a[0]).replace(/%s/g, () => String(a[i++])); } catch {}
      errs.push('CONSOLE: ' + t.replace(/\s+/g, ' ').slice(0, 220));
    });
    await p.goto('http://localhost:8098/', { waitUntil: 'domcontentloaded', timeout: 180000 });
    await p.evaluate(([a, m, pl]) => {
      localStorage.setItem('aysa-v1', JSON.stringify({ state: a, version: 1 }));
      localStorage.setItem('aysa-money-v1', JSON.stringify({ state: m, version: 1 }));
      localStorage.setItem('aysa-plan-v1', JSON.stringify({ state: pl, version: 1 }));
    }, [aysa, money, plan]);
    for (const item of [...ROUTES, ...SECTIONS]) {
      const [route, tab] = Array.isArray(item) ? item : [item, null];
      const r = tab ? `${route}#${tab}` : route;
      errs = [];
      await p.goto('http://localhost:8098' + route, { waitUntil: 'domcontentloaded' });
      await p.clock.runFor(3000);
      await p.waitForTimeout(1200);
      if (tab) {
        await p.getByRole('tab', { name: tab }).click();
        await p.clock.runFor(1000);
        await p.waitForTimeout(500);
      }
      await p.clock.runFor(1500);
      const ov = await p.evaluate(overlaps);
      const name = `${width}_${scheme}${r.replace(/[\/#]/g, '_') || '_today'}`;
      await p.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
      report.push({ scheme: `${width} ${scheme}`, r, errs: [...new Set(errs)].slice(0, 4), ov });
    }
    await ctx.close();
  }
  for (const x of report) console.log(`${x.scheme.padEnd(9)} ${x.r.padEnd(18)} errors:${x.errs.length} overlaps:${x.ov.length}${x.errs.length ? '\n   ' + x.errs.join('\n   ') : ''}${x.ov.length ? '\n   ' + x.ov.join('\n   ') : ''}`);
  const bad = report.filter((x) => x.ov.length || x.errs.some((e) => e.startsWith('PAGE')));
  console.log(bad.length ? `\n${bad.length} screen(s) with problems` : '\nAll screens OK');
  await b.close();
  process.exit(bad.length ? 1 : 0);
})();
