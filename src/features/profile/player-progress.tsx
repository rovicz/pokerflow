import Link from 'next/link';
import type { UserStats } from '../../auth/validation.ts';
import { fillWeeklyStats, recentWeekStarts, type WeeklyStat } from './weekly-stats.ts';
import './player-progress.css';

const number = new Intl.NumberFormat('pt-BR');
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 });
const shortDate = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'UTC',
});

function sample(won: number, played: number) {
  return `${number.format(won)} de ${number.format(played)} ${played === 1 ? 'mão' : 'mãos'}`;
}

export default function PlayerProgress({
  stats,
  weeklyStats,
}: {
  stats: UserStats | null;
  weeklyStats: WeeklyStat[] | null;
}) {
  const weeks = recentWeekStarts();
  const rows = fillWeeklyStats(weeklyStats ?? [], weeks);
  const maxHands = Math.max(1, ...rows.map((row) => row.hands_played));
  const played = stats?.hands_played ?? 0;
  const won = stats?.hands_won ?? 0;
  const metrics = [
    { label: 'Mãos jogadas', value: played },
    { label: 'Mãos vencidas', value: won },
    { label: 'Partidas vencidas', value: stats?.matches_won ?? 0 },
    { label: 'Maior pote', value: stats?.biggest_pot ?? 0 },
  ];

  return (
    <section className="panel profile-card player-progress" aria-labelledby="progress-title">
      <div className="progress-heading">
        <h2 id="progress-title">Minha evolução</h2>
        <Link href="/ranking" className="pb-ranking-cta">
          Ver Ranking <span aria-hidden="true">→</span>
        </Link>
      </div>
      <dl className="pb-kpis progress-totals" aria-label="Visão acumulada">
        {metrics.map(({ label, value }) => (
          <div className="pb-kpi" key={label}>
            <dt>
              <small>{label}</small>
            </dt>
            <dd>
              <b>{stats ? number.format(value) : '—'}</b>
            </dd>
          </div>
        ))}
        <div className="pb-kpi">
          <dt>
            <small>Taxa de vitória por mão</small>
          </dt>
          <dd>
            <b>{played > 0 ? percent.format(won / played) : '—'}</b>
            {played > 0 && <small> · {sample(won, played)}</small>}
          </dd>
        </div>
      </dl>
      <h3>Últimas 8 semanas</h3>
      <p className="lm-desc">
        Mãos em mesas com pelo menos dois jogadores humanos, no horário de São Paulo.
      </p>
      {weeklyStats === null ? (
        <p role="status">Não foi possível carregar a evolução semanal.</p>
      ) : rows.length === 0 ? (
        <p>Nenhuma mão registrada no histórico semanal deste período.</p>
      ) : (
        <ul className="progress-weeks">
          {rows.map(({ week_start, hands_played, hands_won }) => (
            <li key={week_start}>
              <div>
                Semana de{' '}
                <time dateTime={week_start}>{shortDate.format(new Date(week_start))}</time>
                {week_start === weeks.at(-1) && <small>Em andamento</small>}
              </div>
              <div className="progress-bar" aria-hidden="true">
                <span style={{ width: `${(hands_played / maxHands) * 100}%` }} />
              </div>
              <div>
                <strong>{hands_played > 0 ? percent.format(hands_won / hands_played) : '—'}</strong>
                <small>
                  {hands_played > 0 ? sample(hands_won, hands_played) : 'Sem mãos jogadas'}
                </small>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
