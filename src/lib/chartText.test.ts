import assert from 'node:assert/strict';
import { test } from 'node:test';

import { statsNeedSmallText } from './chartText.ts';

test('statsNeedSmallText: short values keep full size', () => {
  assert.equal(statsNeedSmallText(['4h 1m', '₹323', '28h']), false);
});

test('statsNeedSmallText: one long value makes the whole row smaller, so sizes match', () => {
  assert.equal(statsNeedSmallText(['4h 1m', '5h 18m', '28h']), true);
  assert.equal(statsNeedSmallText(['₹323', '₹1,540', '₹1,940']), true);
});

test('statsNeedSmallText: empty row', () => {
  assert.equal(statsNeedSmallText([]), false);
});
