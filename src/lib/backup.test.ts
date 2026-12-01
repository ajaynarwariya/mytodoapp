import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateBackup } from './backupFormat.ts';

test('backup validation', () => {
  assert.equal(validateBackup({ app: 'aysa', format: 1, exportedAt: 'x', data: { 'aysa-v1': '{"state":{}}' } }), null);
  assert.match(validateBackup({ app: 'other' })!, /not an Aysa backup/);
  assert.match(validateBackup({ app: 'aysa', format: 1, data: { 'evil-key': '{}' } })!, /damaged or from another app/);
  assert.match(validateBackup({ app: 'aysa', format: 1, data: { 'aysa-v1': '{broken' } })!, /damaged/);
});
