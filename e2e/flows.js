// Walks through what a person does in Aysa (set up, water, money, own transfer, tasks, date picker) with pass/fail checks.
// Run with the web dev server on port 8098:  npx expo start --web --port 8098   then   node e2e/flows.js
// Screenshots go to e2e/output (not committed).
const path = require('path');
const fs = require('fs');
const OUT = path.join(__dirname, 'output');
fs.mkdirSync(OUT, { recursive: true });
const { chromium } = require('playwright');
const results = [];
const check = (name, ok, extra = '') => results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  (' + extra + ')' : ''}`);
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 400, height: 860 } })).newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  const go = async (path) => { await p.goto('http://localhost:8098' + path, { waitUntil: 'networkidle', timeout: 180000 }); await p.waitForTimeout(1500); };
  const body = () => p.locator('body').innerText();
  const save = async () => { await p.getByText(/^Save( changes)?$/).last().click(); await p.waitForTimeout(700); };

  try {
  // 1. First start: set up and finish the welcome screen
  await go('/');
  check('Fresh install shows the welcome screen', (await body()).includes('Hi, I’m Nova'));
  await p.getByLabel('YOUR NAME').fill('Ajay').catch(async () => p.locator('input').first().fill('Ajay'));
  await p.getByLabel(/wake-up time: .*Tap to choose/).click();
  await p.waitForTimeout(500);
  const h = await p.getByLabel('Hour', { exact: true }).boundingBox();
  await p.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await p.mouse.wheel(0, -44); // 7 -> 6
  await p.waitForTimeout(600);
  await save();
  check('Wake-up time set with the scroll wheel', (await p.getByLabel(/wake-up time: .*Tap to choose/).getAttribute('aria-label')).includes('6:00 AM'));
  await p.getByText('Start Aysa').click();
  await p.waitForTimeout(2500);
  check('Start Aysa opens Today with your name', /Good (morning|afternoon|evening|night), Ajay/.test(await body()));

  // 2. Data survives closing and reopening the app
  await go('/');
  const t = await body();
  check('Reopening the app keeps you set up (no welcome screen again)', !t.includes('Hi, I’m Nova') && t.includes('Ajay'));
  await go('/settings');
  check('Reopening keeps the wake-up time', (await p.getByLabel(/wake-up time: .*Tap to choose/).getAttribute('aria-label')).includes('6:00 AM'));

  // 3. Water
  await go('/');
  for (let i = 0; i < 8; i++) { await p.getByLabel('Add a glass of water').first().click(); await p.waitForTimeout(150); }
  await p.waitForTimeout(800);
  check('Adding 8 glasses reaches the water goal', (await body()).includes('Goal reached'));
  await go('/');
  check('Glasses are still there after reopening', (await body()).includes('Goal reached'));

  // 4. Money: add an expense by hand
  await go('/money-add');
  await p.locator('input').first().fill('250');
  await p.getByPlaceholder(/Swiggy, vegetable shop/).fill('Tea stall');
  await save();
  await go('/money');
  let m = await body();
  check('A typed expense shows as “To Tea stall”', m.includes('To Tea stall'));
  check('Total expenses include it', /TOTAL EXPENSES\s*₹250/.test(m), m.match(/TOTAL EXPENSES\s*\S+/)?.[0]);

  // 5. Mark it as an own transfer -> left out of the total
  await p.getByText('To Tea stall').first().click();
  await p.waitForTimeout(1200);
  await p.getByLabel('Own transfer').click();
  await save();
  await go('/money');
  m = await body();
  check('Own transfer is left out of total expenses', /TOTAL EXPENSES\s*₹0/.test(m), m.match(/TOTAL EXPENSES\s*\S+/)?.[0]);

  // 6. Income
  await go('/money-add');
  await p.getByText('Income', { exact: true }).click();
  await p.locator('input').first().fill('1000');
  await p.getByPlaceholder(/Office/).fill('Priya');
  await save();
  await go('/money');
  m = await body();
  check('Typed income shows as “From Priya” and counts as income', m.includes('From Priya') && /INCOME\s*₹1,000/.test(m), m.match(/INCOME\s*\S+/)?.[0]);

  // 7. Week / Year views
  await p.getByLabel(/^Show: .*Tap to change/).click();
  await p.getByRole('radio', { name: 'Year' }).click();
  await p.waitForTimeout(600);
  check('Year view shows the year', (await body()).includes('2026'));

  // 8. Plan: add a task and tick it off
  await go('/plan');
  await p.getByPlaceholder(/Add a task for today/).fill('Call the bank');
  await p.getByText('Add', { exact: true }).last().click();
  await p.waitForTimeout(800);
  check('A new task appears in Today', (await body()).includes('Call the bank'));
  await p.getByLabel(/Call the bank/).first().click().catch(() => {});
  await p.waitForTimeout(800);
  check('Ticking the last task shows “All done for today”', (await body()).includes('All done for today'));

  // 9. Date wheel on a payment
  await go('/money-add');
  await p.getByLabel(/date: .*Tap to choose/).click();
  await p.waitForTimeout(500);
  await p.getByText('Yesterday', { exact: true }).click();
  await save();
  check('Picking “Yesterday” sets the payment date', (await p.getByLabel(/date: .*Tap to choose/).getAttribute('aria-label')).includes('Yesterday'));

  } catch (e) { results.push('STOPPED: ' + e.message.split('\n')[0]); }
  results.push(`page crashes: ${errs.length}${errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''}`);
  console.log(results.join('\n'));
  await b.close();
  process.exit(results.some((r) => r.startsWith('FAIL') || r.startsWith('STOPPED')) ? 1 : 0);
})();
