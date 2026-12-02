import { test } from '@jest/globals';
import assert from 'node:assert/strict';
import { fillWeeklyStats, recentWeekStarts } from '../src/features/profile/weekly-stats.ts';

test('a semana de São Paulo vira na segunda-feira às 03:00 UTC', () => {
  assert.equal(recentWeekStarts(new Date('2026-11-30T02:59:59Z')).at(-1), '2026-11-23');
  const weeks = recentWeekStarts(new Date('2026-11-30T03:00:00Z'));
  assert.equal(weeks.at(-1), '2026-11-30');
  assert.equal(weeks[0], '2026-10-12');
});

test('preenche semanas sem mãos somente a partir do primeiro registro', () => {
  const weeks = recentWeekStarts(new Date('2026-11-30T03:00:00Z'));
  const row = { week_start: '2026-11-16', hands_played: 4, hands_won: 1 };
  assert.deepEqual(fillWeeklyStats([], weeks), []);
  assert.deepEqual(fillWeeklyStats([row], weeks), [
    row,
    { week_start: '2026-11-23', hands_played: 0, hands_won: 0 },
    { week_start: '2026-11-30', hands_played: 0, hands_won: 0 },
  ]);
  assert.equal(fillWeeklyStats([{ ...row, week_start: '2026-10-05' }], weeks).length, 8);
});
