'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import type { PublicState } from '../../poker/game-types.ts';
import { HAND_RANKINGS } from '../../poker/hands.ts';
import { MAX_BLIND_LEVEL, blindsForLevel, handsUntilNextLevel } from '../../poker/blinds.ts';
import BrandLogo from './brand-logo';
import Avatar from './avatar';
import { useAuth } from '../auth/use-auth';
import {
  CloseButton,
  IconSoundOn,
  IconSoundOff,
  IconGuide,
  IconShare,
  IconCheck,
  IconExit,
  IconHistory,
  IconTrophy,
} from './ui';

export const phases = [
  ['preflop', 'Pré-flop'],
  ['flop', 'Flop'],
  ['turn', 'Turn'],
  ['river', 'River'],
  ['settled', 'Resultado'],
];
const GUIDE = [
  ['Pré-flop', 'Cada jogador recebe duas cartas privadas.'],
  ['Flop, Turn e River', 'São reveladas 3, 1 e 1 cartas comunitárias.'],
  ['Melhor mão', 'Escolha as melhores cinco cartas entre suas duas e as cinco da mesa.'],
  ['Showdown', 'A melhor mão elegível ganha cada pote; empates dividem o prêmio.'],
  [
    'Atalhos de teclado',
    'Na sua vez: F para Desistir, C para Passar/Pagar, R para Apostar/Aumentar, A para All-in, E para Reações e H para Histórico.',
  ],
];

type Props = {
  s: PublicState | null;
  code?: string;
  now?: number;
  muted: boolean;
  onToggleMute: () => void;
  fourColorCards: boolean;
  onToggleFourColorCards: () => void;
  copied: boolean;
  onInvite: () => void;
  onExit: () => void;
  onOpenAuth?: (view?: 'login' | 'register') => void;
  onOpenHistory?: () => void;
  historyCount?: number;
};

function fmtClock(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

// Barra superior (marca, fase, ações) e o modal do guia rápido.
export default function Topbar({
  s,
  code,
  now = 0,
  muted,
  onToggleMute,
  fourColorCards,
  onToggleFourColorCards,
  copied,
  onInvite,
  onExit,
  onOpenAuth,
  onOpenHistory,
  historyCount = 0,
}: Props) {
  const guide = useRef<HTMLDialogElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const { enabled: authEnabled, user, profile, signOut } = useAuth();
  const inGame = !!s && s.phase !== 'waiting';
  const inLobby = !!s && s.phase === 'waiting';
  const inApp = inGame || inLobby;

  useEffect(() => {
    if (!moreOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [moreOpen]);

  const phaseIdx = inGame
    ? Math.max(
        0,
        phases.findIndex(([pid]) => pid === s.phase),
      )
    : 0;
  const currentPhaseLabel = inGame ? (phases[phaseIdx]?.[1] ?? '') : '';

  const blinds = s?.blinds ?? null;
  const nextBlinds =
    blinds && blinds.level < MAX_BLIND_LEVEL
      ? blindsForLevel(blinds.baseBb, blinds.level + 1)
      : null;
  const handsLeft = blinds && inGame ? handsUntilNextLevel(blinds, s.hand) : null;
  const secsLeft =
    blinds && inGame && blinds.mode === 'time' && blinds.nextAt != null && now > 0
      ? Math.max(0, Math.ceil((blinds.nextAt - now) / 1000))
      : null;
  const levelSoon =
    inGame &&
    !!nextBlinds &&
    ((handsLeft != null && handsLeft <= 1) || (secsLeft != null && secsLeft <= 30));
  return (
    <>
      {/* Topbar: unificada no modo jogo e lobby, clássica na entrada */}
      <header className={inGame ? 'game-topbar has-stagebar' : inLobby ? 'game-topbar' : ''}>
        <div className="game-topbar-left">
          {inApp ? (
            <button
              type="button"
              className="brand brand-return"
              onClick={onExit}
              aria-label="Voltar ao menu"
            >
              <BrandLogo variant="compact" />
            </button>
          ) : (
            <a href="/" className="brand" aria-label="PokerFlow — página inicial">
              <BrandLogo variant="full" />
            </a>
          )}

          {inApp && (
            <div className="game-meta">
              {s.leagueId && (
                <Link
                  className="meta-pill"
                  href={'/ligas?id=' + s.leagueId}
                  aria-label="Ver liga desta mesa"
                >
                  Liga
                </Link>
              )}
              {s.role === 'spectator' && (
                <span className="meta-pill watching-pill">Assistindo</span>
              )}
              {inGame ? (
                <>
                  <span className="meta-pill accent">
                    <span className="meta-lbl-full">Mão </span>#{s.hand}
                  </span>
                  <span className="mobile-phase-pill" aria-label={`Fase: ${currentPhaseLabel}`}>
                    <i>{phaseIdx + 1}/5</i>
                    <span>{currentPhaseLabel}</span>
                  </span>
                </>
              ) : (
                <>
                  <span className="meta-pill accent lobby-phase-pill">Lobby</span>
                  <span className="meta-pill hide-xs">
                    Sala <b>{code}</b>
                  </span>
                </>
              )}
              <span className={'meta-pill' + (levelSoon ? ' is-level-soon' : '')}>
                <span className="meta-lbl-full">{blinds ? `Nv.${blinds.level} ` : 'Blinds '}</span>
                <b>
                  {s.sb}/{s.bb}
                </b>
                {inGame && nextBlinds && handsLeft != null && (
                  <small className="blinds-next hide-xs">
                    {handsLeft === 1 ? ' · próx. mão' : ` · ${handsLeft}m`}
                  </small>
                )}
                {inGame && nextBlinds && secsLeft != null && (
                  <small className="blinds-next hide-xs">
                    {secsLeft === 0 ? ' · próx. mão' : ` · ${fmtClock(secsLeft)}`}
                  </small>
                )}
              </span>
              <span className="meta-pill hide-sm players-pill">
                Jogadores <b>{s.players.length}/8</b>
                {s.spectators.length > 0 && <> · {s.spectators.length} assistindo</>}
              </span>
            </div>
          )}
        </div>

        {/* Stepper de fases integrado na topbar durante a partida */}
        {inGame && (
          <nav className="stagebar" aria-label="Fase da mão">
            {phases.map(([id, label], i) => {
              const isCurrent = id === s.phase;
              const phaseIdx = phases.findIndex(([pid]) => pid === s.phase);
              const isDone = i < phaseIdx;
              return (
                <span
                  className={'stage-step' + (isCurrent ? ' current' : '') + (isDone ? ' done' : '')}
                  key={id}
                  aria-current={isCurrent ? 'step' : undefined}
                >
                  {isCurrent && (
                    <motion.span
                      layoutId="stage-pill"
                      className="stage-pill-bg"
                      transition={{ type: 'tween', duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    />
                  )}
                  <i className="stage-num">{i + 1}</i>
                  <span className="stage-lbl">{label}</span>
                </span>
              );
            })}
          </nav>
        )}

        <div className="header-right">
          {!inApp && <span className="private">● Mesa privada</span>}
          {inGame && onOpenHistory && (
            <button
              type="button"
              className="icon-btn topbar-history-btn"
              onClick={onOpenHistory}
              aria-label="Abrir histórico de mãos"
              title="Histórico de mãos (H)"
            >
              <IconHistory />
              <span className="btn-txt">Histórico</span>
              {historyCount > 0 && <span className="topbar-history-count">{historyCount}</span>}
            </button>
          )}
          <button
            type="button"
            className={'icon-btn' + (inGame ? ' topbar-desktop-tool' : '')}
            onClick={onToggleMute}
            aria-pressed={muted}
            title={muted ? 'Ativar som' : 'Silenciar som'}
          >
            {muted ? <IconSoundOff /> : <IconSoundOn />}
            <span className="btn-txt">{muted ? 'Mudo' : 'Som'}</span>
          </button>
          {!inGame && (
            <Link href="/ranking" className="icon-btn topbar-link-btn" title="Ver ranking do clube">
              <IconTrophy />
              <span className="btn-txt">Ranking</span>
            </Link>
          )}
          {authEnabled &&
            !inApp &&
            (user ? (
              <div className="auth-user-pill">
                <Link
                  href="/perfil"
                  className="auth-user-link"
                  title="Editar perfil e configurações da conta"
                >
                  <Avatar
                    a={
                      profile
                        ? {
                            style: (profile.avatar_style as 'lorelei') || 'lorelei',
                            seed: profile.avatar_seed || profile.username,
                          }
                        : undefined
                    }
                    name={profile?.display_name || user.email || 'Conta'}
                    size={22}
                  />
                  <span className="auth-user-name">
                    {profile?.display_name || user.email?.split('@')[0]}
                  </span>
                </Link>
                <button
                  type="button"
                  className="text-button auth-signout-btn"
                  title="Sair da conta"
                  onClick={() => void signOut()}
                >
                  Sair
                </button>
              </div>
            ) : (
              onOpenAuth && (
                <button
                  type="button"
                  className="outline auth-enter-btn"
                  onClick={() => onOpenAuth('login')}
                >
                  Entrar
                </button>
              )
            ))}
          {s && (
            <button
              type="button"
              className={'icon-btn' + (inGame ? ' topbar-desktop-tool' : '')}
              onClick={() => guide.current?.showModal()}
              title="Guia rápido"
            >
              <IconGuide />
              <span className="btn-txt">Guia</span>
            </button>
          )}
          {s && !s.guided && (
            <button
              type="button"
              className={
                'icon-btn' + (copied ? ' is-copied' : '') + (inGame ? ' topbar-desktop-tool' : '')
              }
              onClick={onInvite}
              title="Copiar link de convite"
            >
              {copied ? <IconCheck /> : <IconShare />}
              <span className="btn-txt">{copied ? 'Copiado!' : 'Convidar'}</span>
            </button>
          )}
          {inGame && (
            <div ref={moreRef} className="topbar-more-wrap">
              <button
                type="button"
                className="icon-btn"
                aria-haspopup="menu"
                aria-expanded={moreOpen}
                aria-label="Mais opções da mesa"
                title="Mais opções"
                onClick={() => setMoreOpen((v) => !v)}
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <circle cx="5" cy="12" r="2" />
                  <circle cx="12" cy="12" r="2" />
                  <circle cx="19" cy="12" r="2" />
                </svg>
              </button>
              {moreOpen && (
                <div className="topbar-more-menu" role="menu" aria-label="Opções da mesa">
                  <button
                    type="button"
                    role="menuitem"
                    className="topbar-more-item"
                    onClick={() => {
                      onToggleMute();
                      setMoreOpen(false);
                    }}
                  >
                    {muted ? <IconSoundOff /> : <IconSoundOn />}
                    <span>{muted ? 'Ativar som' : 'Silenciar som'}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={fourColorCards}
                    className="topbar-more-item"
                    onClick={onToggleFourColorCards}
                  >
                    <span aria-hidden="true">{fourColorCards ? '✓' : '○'}</span>
                    <span>Cartas em quatro cores</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="topbar-more-item"
                    onClick={() => {
                      setMoreOpen(false);
                      guide.current?.showModal();
                    }}
                  >
                    <IconGuide />
                    <span>Guia rápido</span>
                  </button>
                  {!s.guided && (
                    <button
                      type="button"
                      role="menuitem"
                      className={'topbar-more-item' + (copied ? ' is-copied' : '')}
                      onClick={() => {
                        onInvite();
                        setMoreOpen(false);
                      }}
                    >
                      {copied ? <IconCheck /> : <IconShare />}
                      <span>{copied ? 'Link copiado!' : 'Convidar amigos'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
          {s && (
            <button
              type="button"
              className="icon-btn danger-ghost"
              onClick={onExit}
              title="Sair da mesa"
            >
              <IconExit />
              <span className="btn-txt">Sair</span>
            </button>
          )}
        </div>
      </header>

      {/* Modal Guia Rápido */}
      <dialog
        ref={guide}
        className="modal guide-modal"
        onClick={(e) => e.target === guide.current && guide.current?.close()}
      >
        <div className="between">
          <div>
            <div className="eyebrow">Guia rápido</div>
            <h2>Como jogar?</h2>
          </div>
          <CloseButton onClick={() => guide.current?.close()} label="Fechar guia" />
        </div>
        {GUIDE.map(([h, t]) => (
          <div className="gitem" key={h}>
            <h3>{h}</h3>
            <p>{t}</p>
          </div>
        ))}
        <div className="gitem">
          <h3>Classificação das mãos (1º ao 10º)</h3>
          <ol className="guide-ranks">
            {HAND_RANKINGS.map((r) => (
              <li key={r.rank}>
                <span className="gr-ord">{r.ordinal}</span>
                <b>{r.name}</b>
                <small>{r.hint}</small>
              </li>
            ))}
          </ol>
        </div>
      </dialog>
    </>
  );
}
