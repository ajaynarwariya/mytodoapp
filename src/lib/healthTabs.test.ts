import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DEFAULT_HEALTH_TABS, cleanTabs, hiddenTabs, moveTab, toggleTab } from './healthTabs.ts';

test('cleanTabs: drops unknown and repeated sections, never empty, at most 6', () => {
  assert.deepEqual(cleanTabs(undefined), DEFAULT_HEALTH_TABS);
  assert.deepEqual(cleanTabs(['sleep', 'nope', 'sleep', 'water']), ['sleep', 'water']);
  assert.deepEqual(cleanTabs([]), DEFAULT_HEALTH_TABS);
  assert.equal(cleanTabs(['water', 'medicine', 'meals', 'steps', 'weight', 'doctor', 'sleep']).length, 6);
});

test('toggleTab: hide, add at the end, keep one, respect the maximum', () => {
  assert.deepEqual(toggleTab(['water', 'meals'], 'meals'), ['water']);
  assert.deepEqual(toggleTab(['water'], 'water'), ['water']);
  assert.deepEqual(toggleTab(['water'], 'sleep'), ['water', 'sleep']);
  assert.deepEqual(toggleTab(DEFAULT_HEALTH_TABS, 'sleep'), DEFAULT_HEALTH_TABS);
});

test('moveTab and hiddenTabs', () => {
  assert.deepEqual(moveTab(['water', 'sleep', 'mood'], 'sleep', -1), ['sleep', 'water', 'mood']);
  assert.deepEqual(moveTab(['water', 'sleep'], 'water', -1), ['water', 'sleep']);
  assert.deepEqual(moveTab(['water', 'sleep'], 'sleep', 1), ['water', 'sleep']);
  assert.deepEqual(hiddenTabs(['water', 'steps', 'medicine', 'meals', 'weight']), ['doctor', 'sleep', 'mood']);
});
