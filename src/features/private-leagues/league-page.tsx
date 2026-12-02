'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import AuthModal from '../auth/auth-modal';
import { useAuth } from '../auth/use-auth';
import { getRoomToken } from '../poker-room/use-room';
import './league-page.css';

type League = { id: string; name: string };
type LeagueDetail = {
  league: League & { isOwner: boolean };
  standings: { name: string; position: number; wins: number }[];
  results: {
    encounter_id: string;
    winner_name: string;
    participants: string[];
    finished_at: string;
  }[];
};
type PageData = { leagues: League[] } | LeagueDetail;

const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'medium',
  timeZone: 'America/Sao_Paulo',
});

async function readReply<T>(response: Response): Promise<T> {
  const data = await response.json();
  if (!response.ok) throw Error(data.error || 'Não foi possível concluir esta ação.');
  return data as T;
}

export default function LeaguePage({ id }: { id?: string }) {
  const { user, loading, enabled } = useAuth();
  const dialog = useRef<HTMLDialogElement>(null);
  const [invite, setInvite] = useState('');

  useEffect(() => {
    const read = () => setInvite(new URLSearchParams(location.hash.slice(1)).get('convite') ?? '');
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);

  return (
    <main className="league-page">
      <header className="league-header">
        <Link href="/">← Voltar ao PokerFlow</Link>
        {id && <Link href="/ligas">Minhas ligas</Link>}
      </header>
      <h1>Ligas privadas</h1>
      {loading ? (
        <p role="status">Carregando sua conta…</p>
      ) : !enabled ? (
        <p>As ligas estão indisponíveis neste ambiente.</p>
      ) : !user ? (
        <section className="panel league-panel">
          <p>
            {invite
              ? 'Entre na sua conta para aceitar o convite.'
              : 'Entre na sua conta para criar ou acessar uma liga.'}
          </p>
          <button className="primary" type="button" onClick={() => dialog.current?.showModal()}>
            Entrar na conta
          </button>
          <AuthModal dialogRef={dialog} />
        </section>
      ) : (
        <LeagueContent
          key={user.id + ':' + (id ?? '')}
          id={id}
          invite={invite}
          clearInvite={() => setInvite('')}
        />
      )}
    </main>
  );
}

function LeagueContent({
  id,
  invite,
  clearInvite,
}: {
  id?: string;
  invite: string;
  clearInvite: () => void;
}) {
  const router = useRouter();
  const [data, setData] = useState<PageData | null>(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [name, setName] = useState('');
  const [inviteLink, setInviteLink] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (invite) return;
    const controller = new AbortController();
    fetch('/api/ligas' + (id ? '?id=' + encodeURIComponent(id) : ''), { signal: controller.signal })
      .then((response) => readReply<PageData>(response))
      .then(setData)
      .catch((error: Error) => {
        if (!controller.signal.aborted) setLoadError(error.message);
      });
    return () => controller.abort();
  }, [id, invite]);

  async function run(action: () => Promise<void>) {
    setError('');
    setPending(true);
    try {
      await action();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Não foi possível concluir esta ação.');
    } finally {
      setPending(false);
    }
  }

  async function command<T>(body: object, endpoint = '/api/ligas') {
    return readReply<T>(
      await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    );
  }

  function createLeague(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async () => {
      const { id } = await command<{ id: string }>({ op: 'create', name });
      router.push('/ligas?id=' + id);
    });
  }

  function acceptInvite() {
    void run(async () => {
      const { id } = await command<{ id: string }>({ op: 'join', invite });
      clearInvite();
      router.replace('/ligas?id=' + id);
    });
  }

  function createRoom() {
    void run(async () => {
      const token = getRoomToken();
      const { code } = await command<{ code: string }>(
        { op: 'create', token, leagueId: id },
        '/api/game',
      );
      localStorage.setItem('pf-room', code);
      router.push('/?room=' + code);
    });
  }

  function rotateInvite() {
    void run(async () => {
      const { invite } = await command<{ invite: string }>({ op: 'rotate', id });
      setCopied(false);
      setInviteLink(location.origin + '/ligas#convite=' + invite);
    });
  }

  return (
    <>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {invite ? (
        <section className="panel league-panel">
          <h2>Convite para uma liga</h2>
          <p>Aceite o convite para ver o placar da turma e entrar nas mesas oficiais.</p>
          <button className="primary" disabled={pending} type="button" onClick={acceptInvite}>
            Aceitar convite
          </button>
        </section>
      ) : loadError ? (
        <p className="error" role="alert">
          {loadError}
        </p>
      ) : !data ? (
        <p role="status">Carregando ligas…</p>
      ) : 'leagues' in data ? (
        <section className="panel league-panel">
          <h2>Minhas ligas</h2>
          {data.leagues.length > 0 ? (
            <ul>
              {data.leagues.map((league) => (
                <li key={league.id}>
                  <Link href={'/ligas?id=' + league.id}>{league.name}</Link>
                </li>
              ))}
            </ul>
          ) : (
            <p>Você ainda não participa de uma liga.</p>
          )}
          <form className="league-form" onSubmit={createLeague}>
            <label>
              Nome da nova liga
              <input
                required
                maxLength={60}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <button className="primary" disabled={pending || !name.trim()}>
              Criar liga
            </button>
          </form>
        </section>
      ) : (
        <>
          <section className="panel league-panel">
            <h2>{data.league.name}</h2>
            <p>Mesas oficiais valem um ponto para o campeão.</p>
            {data.league.isOwner && (
              <div className="league-actions">
                <button className="primary" disabled={pending} type="button" onClick={createRoom}>
                  Criar mesa oficial
                </button>
                <button className="outline" disabled={pending} type="button" onClick={rotateInvite}>
                  Gerar novo convite
                </button>
                <small>
                  Gerar outro convite invalida o link anterior. Os membros atuais mantêm o acesso.
                </small>
                {inviteLink && (
                  <div className="league-invite">
                    <label>
                      Link do convite
                      <input
                        readOnly
                        value={inviteLink}
                        onFocus={(event) => event.target.select()}
                      />
                    </label>
                    <button
                      className="outline"
                      type="button"
                      onClick={() =>
                        void run(async () => {
                          await navigator.clipboard.writeText(inviteLink);
                          setCopied(true);
                        })
                      }
                    >
                      {copied ? 'Copiado!' : 'Copiar link'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
          <section className="panel league-panel">
            <h2>Classificação</h2>
            <table className="league-standings">
              <thead>
                <tr>
                  <th scope="col">Posição</th>
                  <th scope="col">Jogador</th>
                  <th scope="col">Vitórias</th>
                </tr>
              </thead>
              <tbody>
                {data.standings.map((row, index) => (
                  <tr key={index}>
                    <td>{row.position}º</td>
                    <td>{row.name}</td>
                    <td>{row.wins}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="panel league-panel">
            <h2>Últimos resultados</h2>
            {data.results.length > 0 ? (
              <ul>
                {data.results.map((row) => (
                  <li key={row.encounter_id}>
                    <time dateTime={row.finished_at}>
                      {dateFormat.format(new Date(row.finished_at))}
                    </time>
                    {' · Campeão: '}
                    <strong>{row.winner_name}</strong>
                    <div>Participantes: {row.participants.join(', ')}</div>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Nenhuma mesa oficial foi concluída.</p>
            )}
          </section>
        </>
      )}
    </>
  );
}
