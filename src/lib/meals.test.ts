import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  FOOD_DAYS_KEPT,
  MAX_CUSTOM_MEALS,
  MAX_FOOD_TEXT,
  addCustomMeal,
  addFood,
  allMeals,
  cleanText,
  earlierDays,
  mealFor,
  mealLabel,
  removeFood,
  type FoodEntry,
} from './meals.ts';

const TIMES = { breakfast: '08:30', lunch: '13:30', dinner: '20:30' } as const;
const at = (s: string) => new Date(s);
const food = (id: string, text: string, when = '2026-12-03T09:00:00', meal: string | null = 'breakfast'): FoodEntry => ({ id, at: at(when).getTime(), meal, text });

test('allMeals: the usual three plus your own, in time order', () => {
  const slots = allMeals(TIMES, [{ id: 'c1', label: 'Evening tea', time: '17:00' }, { id: 'c2', label: 'Early snack', time: '06:45' }]);
  assert.deepEqual(slots.map((s) => s.label), ['Early snack', 'Breakfast', 'Lunch', 'Evening tea', 'Dinner']);
  assert.deepEqual(slots.map((s) => s.custom), [true, false, false, true, false]);
});

test('allMeals: works with no meals of your own (older saved data)', () => {
  assert.equal(allMeals(TIMES).length, 3);
  assert.equal(allMeals(TIMES, undefined).length, 3);
});

test('mealFor: picks the nearest meal within 2 hours', () => {
  const slots = allMeals(TIMES, [{ id: 'tea', label: 'Evening tea', time: '17:00' }]);
  assert.equal(mealFor(at('2026-12-03T09:10:00'), slots), 'breakfast');
  assert.equal(mealFor(at('2026-12-03T12:45:00'), slots), 'lunch');
  assert.equal(mealFor(at('2026-12-03T17:20:00'), slots), 'tea');
  assert.equal(mealFor(at('2026-12-03T21:40:00'), slots), 'dinner');
});

test('mealFor: nothing close by means Other (null)', () => {
  assert.equal(mealFor(at('2026-12-03T03:00:00'), allMeals(TIMES)), null);
  assert.equal(mealFor(at('2026-12-03T11:00:00'), allMeals(TIMES)), null);
  assert.equal(mealFor(at('2026-12-03T11:00:00'), []), null);
});

test('mealFor: a late snack near midnight still matches across the day change', () => {
  const slots = allMeals(TIMES, [{ id: 'late', label: 'Late snack', time: '23:45' }]);
  assert.equal(mealFor(at('2026-12-03T00:30:00'), slots), 'late');
});

test('cleanText: trims, joins spaces, keeps it short', () => {
  assert.equal(cleanText('  2 roti,   dal \n rice  ', 50), '2 roti, dal rice');
  assert.equal(cleanText('x'.repeat(300), MAX_FOOD_TEXT).length, MAX_FOOD_TEXT);
  assert.equal(cleanText('   ', 10), '');
});

test('addCustomMeal: adds a named meal at a time', () => {
  const r = addCustomMeal([], '  Evening   tea ', '17:00', 'id1');
  assert.ok(r.ok);
  assert.deepEqual(r.ok && r.list, [{ id: 'id1', label: 'Evening tea', time: '17:00' }]);
});

test('addCustomMeal: refuses no name, a bad time, a repeat name, and too many', () => {
  const no = addCustomMeal([], '   ', '17:00', 'a');
  assert.equal(no.ok, false);
  assert.match(!no.ok ? no.error : '', /name/);
  assert.equal(addCustomMeal([], 'Tea', '25:00', 'a').ok, false);
  assert.equal(addCustomMeal([], 'Tea', '', 'a').ok, false);
  const dup = addCustomMeal([], 'lunch', '12:00', 'a');
  assert.equal(dup.ok, false);
  assert.match(!dup.ok ? dup.error : '', /already have/);
  assert.equal(addCustomMeal([{ id: 'x', label: 'Tea', time: '17:00' }], 'TEA', '18:00', 'a').ok, false);
  const full = Array.from({ length: MAX_CUSTOM_MEALS }, (_, i) => ({ id: `m${i}`, label: `Meal ${i}`, time: '10:00' }));
  const r = addCustomMeal(full, 'One more', '11:00', 'z');
  assert.equal(r.ok, false);
  assert.match(!r.ok ? r.error : '', /up to 5/);
});

test('addFood: saves cleaned text on that day, in time order', () => {
  let log = addFood({}, '2026-12-03', food('b', 'Tea', '2026-12-03T10:00:00'));
  log = addFood(log, '2026-12-03', food('a', '  Poha,  tea ', '2026-12-03T08:40:00'));
  assert.deepEqual(log['2026-12-03'].map((e) => [e.id, e.text]), [['a', 'Poha, tea'], ['b', 'Tea']]);
});

test('addFood: empty text is ignored', () => {
  const log = { '2026-12-03': [food('a', 'Poha')] };
  assert.equal(addFood(log, '2026-12-03', food('b', '   ')), log);
});

test('addFood: keeps only the last FOOD_DAYS_KEPT days', () => {
  let log = {};
  for (let i = 0; i < FOOD_DAYS_KEPT + 5; i++) {
    const d = new Date(2026, 0, 1 + i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    log = addFood(log, key, food(`f${i}`, 'Rice'));
  }
  const days = Object.keys(log).sort();
  assert.equal(days.length, FOOD_DAYS_KEPT);
  assert.equal(days[0], '2026-01-06');
});

test('removeFood: removes one entry; an emptied day disappears', () => {
  const log = { '2026-12-03': [food('a', 'Poha'), food('b', 'Tea')] };
  assert.deepEqual(removeFood(log, '2026-12-03', 'a')['2026-12-03'].map((e) => e.id), ['b']);
  assert.equal(removeFood(removeFood(log, '2026-12-03', 'a'), '2026-12-03', 'b')['2026-12-03'], undefined);
  // Unknown day or id: nothing breaks.
  assert.deepEqual(removeFood(log, '2026-01-01', 'a')['2026-12-03'].length, 2);
});

test('earlierDays: past days with food, newest first, not today', () => {
  const log = { '2026-12-03': [food('a', 'x')], '2026-12-01': [food('b', 'y')], '2026-12-02': [food('c', 'z')], '2026-11-30': [] };
  assert.deepEqual(earlierDays(log, '2026-12-03'), ['2026-12-02', '2026-12-01']);
});

test('mealLabel: built-in, your own, and a removed meal shows Other', () => {
  const slots = allMeals(TIMES, [{ id: 'tea', label: 'Evening tea', time: '17:00' }]);
  assert.equal(mealLabel('lunch', slots), 'Lunch');
  assert.equal(mealLabel('tea', slots), 'Evening tea');
  assert.equal(mealLabel('gone', slots), 'Other');
  assert.equal(mealLabel(null, slots), 'Other');
});
