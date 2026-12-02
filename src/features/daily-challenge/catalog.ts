import { HAND_RANKINGS, RANKS } from '../../poker/hands.ts';

type Prompt = {
  id: string;
  question: string;
  groups: { label: string; cards: number[] }[];
  options: string[];
  answer: number;
  explanation: string;
};

const cards = (list: string) =>
  list
    .split(' ')
    .map((card) => 13 * 'shdc'.indexOf(card.at(-1)!) + RANKS.indexOf(card.slice(0, -1)));

function combination(
  id: string,
  board: string,
  hand: string,
  ranks: number[],
  answer: number,
  explanation: string,
) {
  return {
    kind: 'combination' as const,
    id,
    answer,
    explanation,
    question: 'Qual é a melhor combinação de cinco cartas?',
    groups: [
      { label: 'Comunitárias', cards: cards(board) },
      { label: 'Sua mão', cards: cards(hand) },
    ],
    options: ranks.map((rank) => HAND_RANKINGS[rank - 1].name),
    ranks,
  };
}

function showdown(
  id: string,
  board: string,
  a: string,
  b: string,
  answer: number,
  explanation: string,
) {
  return {
    kind: 'showdown' as const,
    id,
    answer,
    explanation,
    question: 'Quem vence neste showdown?',
    groups: [
      { label: 'Comunitárias', cards: cards(board) },
      { label: 'Jogador A', cards: cards(a) },
      { label: 'Jogador B', cards: cards(b) },
    ],
    options: ['Jogador A', 'Jogador B', 'Empate'],
  };
}

function odds(id: string, pot: number, cost: number, percentages: number[], answer: number) {
  return {
    kind: 'odds' as const,
    id,
    answer,
    pot,
    cost,
    percentages,
    question: `No river, o pote tem ${pot} fichas após a aposta do adversário. Pagar custa ${cost} e encerra a ação. Sem empates, qual é a chance mínima de vencer para que pagar empate no longo prazo?`,
    groups: [],
    options: percentages.map((percentage) => percentage + '%'),
    explanation: `Divida ${cost}, o custo para pagar, por ${pot + cost}, o pote depois do seu pagamento. Isso dá ${percentages[answer]}%.`,
  };
}

// Preserve a ordem. Uma expansão futura deve começar em data planejada, com um novo ciclo.
export const challenges = [
  combination(
    'wheel',
    '2s 3h 4d Kc 9s',
    'As 5h',
    [7, 6, 5],
    1,
    'O ás vale como carta baixa em A–2–3–4–5, uma sequência de cinco.',
  ),
  odds('pot-180-60', 180, 60, [20, 25, 33], 1),
  showdown(
    'ace-kicker',
    'Ks Kd 8c 4h 2s',
    'Ah 7d',
    'Qs Jc',
    0,
    'Ambos têm um par de reis. O ás do jogador A supera a dama do jogador B no primeiro desempate.',
  ),
  combination(
    'full-house',
    '8s 8d Kh Kc 2s',
    '8h Qd',
    [4, 8, 7],
    0,
    'Três oitos e dois reis formam um full house.',
  ),
  showdown(
    'board-straight',
    '5s 6h 7d 8c 9s',
    'Ah 2d',
    'Ks Qc',
    2,
    'A melhor mão de ambos é a sequência de cinco a nove que está na mesa.',
  ),
  odds('pot-150-50', 150, 50, [20, 33, 25], 2),
  combination(
    'flush',
    '2h 7h Jh Kc 9h',
    'Ah 5s',
    [6, 5, 2],
    1,
    'Ás, valete, nove, sete e dois de copas formam um flush.',
  ),
  showdown(
    'higher-pair',
    '2s 5h 8d Jc Kh',
    '7d 7s',
    'Qs Qc',
    1,
    'O par de damas vence o par de setes.',
  ),
  odds('pot-90-10', 90, 10, [10, 20, 25], 0),
  combination(
    'quads',
    'Qs Qd Qh 2s Kc',
    'Qc 5h',
    [7, 4, 3],
    2,
    'As quatro damas formam uma quadra.',
  ),
  showdown(
    'higher-two-pair',
    'As 9h 7d 4c 2s',
    '9d 7s',
    'Ah 4d',
    1,
    'O jogador B tem ases e quatros. O par de ases supera o par de noves, o par mais alto do jogador A.',
  ),
  combination(
    'royal',
    '10d Jd Qd 2s 9c',
    'Kd Ad',
    [1, 2, 5],
    0,
    'De dez a ás, todas de ouros, formam um Royal Flush.',
  ),
  odds('pot-120-80', 120, 80, [30, 40, 60], 1),
  showdown(
    'higher-full-house',
    'Js Jd 4c 4h 2s',
    'Jc 8d',
    '4d Ah',
    0,
    'Nos dois full houses, a trinca decide primeiro. Três valetes vencem três quatros.',
  ),
] satisfies Prompt[];

const saoPaulo = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' });
export const challengeDate = (now: Date) => saoPaulo.format(now);

export function challengeForDate(date: string) {
  const days = (Date.parse(date) - Date.parse('2026-12-01')) / 86_400_000;
  return challenges[((days % challenges.length) + challenges.length) % challenges.length];
}
