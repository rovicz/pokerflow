import { expect, test } from '@jest/globals';
import {
  challengeDate,
  challengeForDate,
  challenges,
} from '../src/features/daily-challenge/catalog.ts';
import { bestHand } from '../src/poker/hands.ts';

test('todos os 14 cenários têm uma resposta verificável', () => {
  expect(challenges).toHaveLength(14);
  expect(new Set(challenges.map((entry) => entry.id)).size).toBe(14);
  for (const entry of challenges) {
    const cards = entry.groups.flatMap((group) => group.cards);
    expect(cards.every((c) => Number.isInteger(c) && c >= 0 && c < 52)).toBe(true);
    expect(new Set(cards).size).toBe(cards.length);
    if (entry.kind === 'combination') {
      expect(bestHand(cards)?.rank).toBe(entry.ranks[entry.answer]);
    } else if (entry.kind === 'showdown') {
      const [board, a, b] = entry.groups.map((group) => group.cards);
      const first = bestHand([...board, ...a])!.score;
      const second = bestHand([...board, ...b])!.score;
      expect(first > second ? 0 : first < second ? 1 : 2).toBe(entry.answer);
    } else {
      expect((entry.cost / (entry.pot + entry.cost)) * 100).toBeCloseTo(
        entry.percentages[entry.answer],
      );
    }
  }
});

test('o catálogo avança à meia-noite paulista e repete após 14 dias', () => {
  const before = challengeDate(new Date('2026-12-02T02:59:59Z'));
  const after = challengeDate(new Date('2026-12-02T03:00:00Z'));
  expect(before).toBe('2026-12-01');
  expect(after).toBe('2026-12-02');
  expect(challengeForDate(before)).toBe(challenges[0]);
  expect(challengeForDate(after)).toBe(challenges[1]);
  expect(challengeForDate('2026-12-15')).toBe(challenges[0]);
});
