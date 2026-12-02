import type { Hand } from './game-types.ts';

type ShowdownRow = { name: string; hand: Hand | null };
export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export const SUITS = ['♠', '♥', '♦', '♣'];

export const HAND_RANKINGS = [
  {
    rank: 1,
    ordinal: '1º',
    name: 'Royal Flush',
    shortName: 'Royal',
    hint: '10, J, Q, K e A do mesmo naipe.',
  },
  {
    rank: 2,
    ordinal: '2º',
    name: 'Straight Flush',
    shortName: 'St. Flush',
    hint: 'Cinco cartas em sequência do mesmo naipe.',
  },
  {
    rank: 3,
    ordinal: '3º',
    name: 'Quadra',
    shortName: 'Quadra',
    hint: 'Quatro cartas do mesmo valor.',
  },
  {
    rank: 4,
    ordinal: '4º',
    name: 'Full House',
    shortName: 'Full House',
    hint: 'Uma trinca combinada com um par.',
  },
  {
    rank: 5,
    ordinal: '5º',
    name: 'Flush',
    shortName: 'Flush',
    hint: 'Cinco cartas do mesmo naipe, fora de sequência.',
  },
  {
    rank: 6,
    ordinal: '6º',
    name: 'Sequência',
    shortName: 'Sequência',
    hint: 'Cinco cartas em ordem consecutiva de naipes mistos.',
  },
  {
    rank: 7,
    ordinal: '7º',
    name: 'Trinca',
    shortName: 'Trinca',
    hint: 'Três cartas do mesmo valor.',
  },
  {
    rank: 8,
    ordinal: '8º',
    name: 'Dois Pares',
    shortName: '2 Pares',
    hint: 'Dois pares de valores diferentes.',
  },
  {
    rank: 9,
    ordinal: '9º',
    name: 'Um Par',
    shortName: 'Um Par',
    hint: 'Duas cartas do mesmo valor.',
  },
  {
    rank: 10,
    ordinal: '10º',
    name: 'Carta Alta',
    shortName: 'Carta Alta',
    hint: 'A carta mais alta decide quando não há combinação.',
  },
];

export const rankLabel = (c: number) => RANKS[c % 13];
export const suitLabel = (c: number) => SUITS[Math.floor(c / 13)];
export const cardLabel = (c: number) => rankLabel(c) + suitLabel(c);
const suitNames = ['espadas', 'copas', 'ouros', 'paus'];
const rankNames = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'valete', 'dama', 'rei', 'ás'];
export const spokenCardLabel = (c: number) =>
  rankNames[c % 13] + ' de ' + suitNames[Math.floor(c / 13)];

const cardRankVal = (c: number) => (c % 13) + 2;
const CORE_COUNTS = [1, 2, 4, 3, 5, 5, 5, 4, 5];

function evaluateFive(cs: number[]) {
  const r = cs.map(cardRankVal).sort((a, b) => b - a),
    groups = [...new Set(r)]
      .map((v) => [r.filter((x) => x === v).length, v])
      .sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const flush = cs.every((c) => Math.floor(c / 13) === Math.floor(cs[0] / 13));
  const straight =
    new Set(r).size === 5 ? (r[0] - r[4] === 4 ? r[0] : r.join(',') === '14,5,4,3,2' ? 5 : 0) : 0;
  const a =
    flush && straight
      ? [8, straight]
      : groups[0][0] === 4
        ? [7, ...groups.map((g) => g[1])]
        : groups[0][0] === 3 && groups[1][0] === 2
          ? [6, ...groups.map((g) => g[1])]
          : flush
            ? [5, ...r]
            : straight
              ? [4, straight]
              : groups[0][0] === 3
                ? [3, ...groups.map((g) => g[1])]
                : groups[0][0] === 2 && groups[1][0] === 2
                  ? [2, ...groups.map((g) => g[1])]
                  : groups[0][0] === 2
                    ? [1, ...groups.map((g) => g[1])]
                    : [0, ...r];
  return Array.from({ length: 6 }, (_, i) => a[i] || 0).reduce((s, v) => s * 15 + v, 0);
}

function orderHand(cards: number[], category: number) {
  const byVal = [...cards].sort((a, b) => cardRankVal(b) - cardRankVal(a) || a - b);
  if (category === 8 || category === 4) {
    const wheel = byVal.map(cardRankVal).join(',') === '14,5,4,3,2';
    return wheel ? [byVal[0], ...byVal.slice(1).reverse()] : byVal.reverse();
  }
  if (category === 5) return byVal;
  const freq = new Map<number, number>();
  for (const c of byVal) freq.set(cardRankVal(c), (freq.get(cardRankVal(c)) || 0) + 1);
  return byVal.sort(
    (a, b) =>
      freq.get(cardRankVal(b))! - freq.get(cardRankVal(a))! ||
      cardRankVal(b) - cardRankVal(a) ||
      a - b,
  );
}

export function bestHand(cs: number[]): Hand | null {
  let best = 0,
    cards: number[] = [];
  for (let a = 0; a < cs.length - 4; a++)
    for (let b = a + 1; b < cs.length - 3; b++)
      for (let c = b + 1; c < cs.length - 2; c++)
        for (let d = c + 1; d < cs.length - 1; d++)
          for (let e = d + 1; e < cs.length; e++) {
            const candidate = [cs[a], cs[b], cs[c], cs[d], cs[e]],
              value = evaluateFive(candidate);
            if (!cards.length || value > best) {
              best = value;
              cards = candidate;
            }
          }
  if (!cards.length) return null;
  const category = Math.floor(best / 15 ** 5),
    royal = category === 8 && Math.floor(best / 15 ** 4) % 15 === 14;
  return {
    score: best,
    cards: orderHand(cards, category),
    rank: royal ? 1 : 10 - category,
    coreCount: CORE_COUNTS[category],
  };
}

export function score(cs: number[]) {
  return bestHand(cs)?.score || 0;
}

export function describeLiveHand(
  holeCards: number[],
  board: number[],
): { label: string; rank?: number; highlightCards: Set<number> } | null {
  const hole = holeCards.filter((c) => c >= 0);
  const community = board.filter((c) => c >= 0);
  if (hole.length < 2) return null;
  if (hole.length + community.length >= 5) {
    const hand = bestHand([...hole, ...community]);
    if (!hand) return null;
    return {
      label: describeHand(hand),
      rank: hand.rank,
      highlightCards: new Set(hand.cards.slice(0, hand.coreCount)),
    };
  }
  const [hi, lo] = [...hole].sort((a, b) => cardRankVal(b) - cardRankVal(a));
  if (hi % 13 === lo % 13) {
    return { label: `Par de ${rankLabel(hi)}`, rank: 9, highlightCards: new Set(hole) };
  }
  if (Math.floor(hi / 13) === Math.floor(lo / 13)) {
    return {
      label: `${rankLabel(hi)}-${rankLabel(lo)} mesmo naipe`,
      highlightCards: new Set([hi]),
    };
  }
  return { label: `Carta alta ${rankLabel(hi)}`, highlightCards: new Set([hi]) };
}

export function describeHand(hand: Hand | null) {
  if (!hand?.cards?.length) return '';
  const r = (i: number) => rankLabel(hand.cards[i]);
  switch (hand.rank) {
    case 1:
      return 'Royal Flush';
    case 2:
      return 'Straight Flush';
    case 3:
      return `Quadra de ${r(0)}`;
    case 4:
      return 'Full House';
    case 5:
      return 'Flush';
    case 6:
      return 'Sequência';
    case 7:
      return `Trinca de ${r(0)}`;
    case 8:
      return 'Dois Pares';
    case 9:
      return `Par de ${r(0)}`;
    default:
      return 'Carta Alta';
  }
}

export function analyzeShowdown(winnerRows: ShowdownRow[], runnerUpRow?: ShowdownRow | null) {
  if (!winnerRows?.length || !winnerRows[0]?.hand) {
    return { headline: '', decisiveIndex: null };
  }
  const { hand } = winnerRows[0];
  const wDesc = describeHand(hand);

  if (winnerRows.length > 1) {
    return {
      headline: `Empate com ${wDesc} — pote dividido`,
      decisiveIndex: null,
    };
  }

  if (runnerUpRow?.hand) {
    const r = runnerUpRow.hand;
    const rDesc = describeHand(r);
    if (hand.rank < r.rank) {
      return {
        headline: `${wDesc} venceu ${rDesc}`,
        decisiveIndex: null,
      };
    }
    if (hand.rank === r.rank) {
      if (wDesc !== rDesc) {
        return {
          headline: `${wDesc} venceu ${rDesc}`,
          decisiveIndex: null,
        };
      }
      for (let i = 0; i < 5; i++) {
        const wc = hand.cards[i],
          rc = r.cards[i];
        if (wc != null && rc != null && wc % 13 !== rc % 13) {
          return {
            headline: `Desempate: ${cardLabel(wc)} bateu ${cardLabel(rc)}`,
            decisiveIndex: i,
          };
        }
      }
    }
  }

  return {
    headline: `Venceu com ${wDesc}`,
    decisiveIndex: null,
  };
}

export function explainVictory(winnerRows: ShowdownRow[], runnerUpRow?: ShowdownRow | null) {
  return analyzeShowdown(winnerRows, runnerUpRow).headline;
}
