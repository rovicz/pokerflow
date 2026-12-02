export type WeeklyStat = {
  week_start: string;
  hands_played: number;
  hands_won: number;
};

const saoPauloDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' });
const weekMs = 7 * 24 * 60 * 60 * 1000;

// UTC dates represent calendar days in São Paulo, independent of the browser clock zone.
export function recentWeekStarts(now = new Date()) {
  const date = new Date(saoPauloDate.format(now) + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return Array.from({ length: 8 }, (_, index) =>
    new Date(date.getTime() - (7 - index) * weekMs).toISOString().slice(0, 10),
  );
}

export function fillWeeklyStats(rows: WeeklyStat[], weeks: string[]) {
  const byWeek = new Map(rows.map((row) => [row.week_start, row]));
  const first = weeks.findIndex((week) => rows.some((row) => row.week_start <= week));
  if (first < 0) return [];
  return weeks
    .slice(first)
    .map((week) => byWeek.get(week) ?? { week_start: week, hands_played: 0, hands_won: 0 });
}
