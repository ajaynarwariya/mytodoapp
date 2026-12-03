import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bodyPosition, pineTrees, pines, ridge, ridgeY } from './landscape.ts';

const W = 360;
const H = 250;

test('ridgeY: the ridge stays within its height band across the whole card', () => {
  for (let x = 0; x <= W; x += 5) {
    const y = ridgeY(W, x, H - 70, 16, 0.6);
    assert.ok(y >= H - 70 - 16 && y <= H - 70 + 16, `x=${x} y=${y}`);
  }
});

test('ridge: a closed shape from the bottom-left corner to the bottom-right corner', () => {
  const d = ridge(W, H, H - 46, 12, 2.4);
  assert.ok(d.startsWith(`M0 ${H}`));
  assert.ok(d.endsWith(`L${W} ${H} Z`));
  assert.ok(!d.includes('NaN'));
});

test('ridges are layered: far mountains sit higher than the near hill', () => {
  const avg = (base: number, amp: number, seed: number) => {
    let s = 0;
    for (let x = 0; x <= W; x += 10) s += ridgeY(W, x, base, amp, seed);
    return s / (W / 10 + 1);
  };
  assert.ok(avg(H - 70, 16, 0.6) < avg(H - 46, 12, 2.4));
  assert.ok(avg(H - 46, 12, 2.4) < avg(H - 22, 8, 4.2));
});

test('pineTrees: trees stand on the hill, inside the card, with gaps between clumps', () => {
  const trees = pineTrees(W, H - 22, 8, 4.2);
  const slots = Math.round(W / 9);
  assert.ok(trees.length > slots / 3, `only ${trees.length} trees`);
  assert.ok(trees.length < slots, 'no gaps in the tree line');
  for (const t of trees) {
    assert.ok(Math.abs(t.y - (ridgeY(W, t.x, H - 22, 8, 4.2) + 2)) < 1e-9);
    assert.ok(t.x > -10 && t.x < W + 10);
    assert.ok(t.h >= 7 && t.h <= 15);
    assert.ok(t.y - t.h > H - 60, 'a tree reaches up into the sky');
  }
});

test('pines: one triangle per tree, no broken numbers', () => {
  const d = pines(W, H - 22, 8, 4.2);
  assert.equal((d.match(/Z/g) ?? []).length, pineTrees(W, H - 22, 8, 4.2).length);
  assert.ok(!d.includes('NaN'));
});

test('bodyPosition: the sun starts low on the left, is highest at midday, and sets low on the right', () => {
  const at = (t: number) => bodyPosition(t, W, 20, W - 20, H - 46, H - 150);
  assert.deepEqual(at(0), { x: 20, y: H - 46 });
  assert.deepEqual(at(1), { x: W - 20, y: H - 46 });
  assert.equal(at(0.5).x, W / 2);
  assert.ok(at(0.5).y < at(0.25).y && at(0.25).y < at(0).y);
  // Past the ends it stays put rather than leaving the card.
  assert.deepEqual(at(-1), at(0));
  assert.deepEqual(at(2), at(1));
});

test('bodyPosition: the sun sets behind the hills (its low point is below the far ridge)', () => {
  const { y } = bodyPosition(0, W, 20, W - 20, H - 46, H - 150);
  assert.ok(y > ridgeY(W, 20, H - 70, 16, 0.6));
});
