import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bestStreak, currentStreak, keptWindow, guessIcon, habitIcon, screenMinutes, taskIcon, taskReminderTime, tasksForToday, upcomingTasks, type Task } from './plan.ts';
import type { ScreenEvent } from './phone.ts';

let n = 0;
const task = (p: Partial<Task>): Task => ({ id: String(++n), title: 't', notes: '', priority: 'medium', area: 'work', due: null, done: false, doneAt: null, createdAt: 0, ...p });

test('today list: open first by priority, overdue included, future excluded, done today last', () => {
  const todayStart = new Date('2026-12-01T00:00:00').getTime();
  const list = tasksForToday(
    [
      task({ title: 'low', priority: 'low' }),
      task({ title: 'high', priority: 'high', due: '2026-12-01' }),
      task({ title: 'overdue', priority: 'medium', due: '2026-11-28' }),
      task({ title: 'future', due: '2026-12-05' }),
      task({ title: 'done today', done: true, doneAt: todayStart + 3600_000 }),
      task({ title: 'done yesterday', done: true, doneAt: todayStart - 3600_000 }),
    ],
    '2026-12-01',
    todayStart,
  );
  assert.deepEqual(list.map((t) => t.title), ['high', 'overdue', 'low', 'done today']);
  assert.equal(upcomingTasks([task({ title: 'future', due: '2026-12-05' })], '2026-12-01').length, 1);
});

test('streaks', () => {
  const done = ['2026-11-28', '2026-11-29', '2026-11-30'];
  assert.equal(currentStreak(done, '2026-12-01'), 3); // today not ticked yet: still alive
  assert.equal(currentStreak([...done, '2026-12-01'], '2026-12-01'), 4);
  assert.equal(currentStreak(['2026-11-28'], '2026-12-01'), 0); // broken
  assert.equal(bestStreak(['2026-11-01', '2026-11-02', '2026-11-05', '2026-11-06', '2026-11-07']), 3);
  assert.equal(currentStreak(['2026-02-28', '2026-03-01'], '2026-03-01'), 2); // month edge
});

test('phone-free window allows 2 minutes of glances', () => {
  const T = (s: string) => new Date(`2026-12-01T${s}:00`).getTime();
  const ev = (s: string, type: ScreenEvent['type']): ScreenEvent => ({ t: T(s), type });
  const glance = [ev('07:10', 'on'), ev('07:11', 'off')];
  assert.equal(screenMinutes(glance, T('07:00'), T('07:30')), 1);
  assert.equal(keptWindow(glance, T('07:00'), T('07:30')), true);
  const scroll = [ev('07:05', 'on'), ev('07:20', 'off')];
  assert.equal(keptWindow(scroll, T('07:00'), T('07:30')), false);
});

test('task reminder time uses the due day, or today when undated', () => {
  const base = { id: 'a', title: 'Call bank', notes: '', priority: 'medium' as const, area: 'work' as const, done: false, doneAt: null, createdAt: 0 };
  assert.equal(taskReminderTime({ ...base, due: '2026-12-05', remindAt: '17:30' }, '2026-12-03')?.toString(), new Date(2026, 11, 5, 17, 30).toString());
  assert.equal(taskReminderTime({ ...base, due: null, remindAt: '09:00' }, '2026-12-03')?.toString(), new Date(2026, 11, 3, 9, 0).toString());
  assert.equal(taskReminderTime({ ...base, due: '2026-12-05', remindAt: null }, '2026-12-03'), null);
  assert.equal(taskReminderTime({ ...base, due: '2026-12-05', remindAt: '09:00', done: true }, '2026-12-03'), null);
});

test('task icon: chosen, guessed from the title, or by area', () => {
  assert.deepEqual(taskIcon({ title: 'Pay electricity bill', area: 'personal' }), { icon: 'bulb', color: 'yellow' });
  assert.deepEqual(taskIcon({ title: 'Call the bank', area: 'work' }), { icon: 'phone', color: 'green' });
  assert.deepEqual(taskIcon({ title: 'Buy groceries', area: 'personal' }), { icon: 'cart', color: 'orange' });
  assert.deepEqual(taskIcon({ title: 'Something', area: 'work' }), { icon: 'briefcase', color: 'blue' });
  assert.deepEqual(taskIcon({ title: 'Something', area: 'personal' }), { icon: 'note', color: 'gray' });
  // Own icon, own colour, or both.
  assert.deepEqual(taskIcon({ title: 'Call mom', area: 'personal', icon: 'heart' }), { icon: 'heart', color: 'green' });
  assert.deepEqual(taskIcon({ title: 'Call mom', area: 'personal', icon: 'heart', color: 'red' }), { icon: 'heart', color: 'red' });
  assert.equal(guessIcon('Book train tickets')?.icon, 'plane');
  assert.equal(guessIcon('Read a book')?.icon, 'book');
  assert.equal(guessIcon('Cardio session'), null); // "car" inside a word does not count
  assert.deepEqual(habitIcon('No sugar'), { icon: 'star', color: 'yellow' });
});
