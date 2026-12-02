'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { MiniCard } from '../poker-room/ui';
import { useFourColorCards } from '../poker-room/use-four-color-cards';
import { challengeDate, challengeForDate } from './catalog';
import './daily-challenge.css';

export default function DailyChallenge({ serverNow }: { serverNow: number }) {
  const [date, setDate] = useState(() => challengeDate(new Date(serverNow)));
  const clockOffset = useRef(0);

  useEffect(() => {
    clockOffset.current = serverNow - Date.now();
    const update = () => setDate(challengeDate(new Date(Date.now() + clockOffset.current)));
    const timer = window.setInterval(update, 1000);
    window.addEventListener('focus', update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', update);
    };
  }, [serverNow]);

  const { enabled, toggle } = useFourColorCards();
  return (
    <main className="daily-page" data-four-color-cards={enabled ? '' : undefined}>
      <header className="daily-header">
        <Link href="/">← Voltar ao PokerFlow</Link>
        <button type="button" className="outline" onClick={toggle} aria-pressed={enabled}>
          Cartas em quatro cores
        </button>
      </header>
      <Challenge
        key={date}
        date={date}
        currentDate={() => challengeDate(new Date(Date.now() + clockOffset.current))}
        onDateChange={setDate}
      />
    </main>
  );
}

function Challenge({
  date,
  currentDate,
  onDateChange,
}: {
  date: string;
  currentDate: () => string;
  onDateChange: (date: string) => void;
}) {
  const challenge = challengeForDate(date);
  const key = `pf-daily:${date}:${challenge.id}`;
  const [selection, setSelection] = useState<number | null>(null);
  const [answer, setAnswer] = useState<number | null>(null);
  const result = useRef<HTMLDivElement>(null);

  function savedAnswer() {
    try {
      const value = localStorage.getItem(key);
      const option = Number(value);
      if (
        value !== null &&
        Number.isInteger(option) &&
        option >= 0 &&
        option < challenge.options.length
      )
        return option;
    } catch {
      // A resposta continua disponível durante a visita.
    }
    return null;
  }

  useEffect(() => {
    const saved = savedAnswer();
    if (saved !== null) setAnswer(saved);
    const onStorage = (event: StorageEvent) => {
      if (event.key === key) {
        const saved = savedAnswer();
        if (saved !== null) setAnswer(saved);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selection === null || answer !== null) return;
    const today = currentDate();
    if (today !== date) {
      onDateChange(today);
      return;
    }
    const saved = savedAnswer();
    if (saved === null) {
      try {
        localStorage.setItem(key, String(selection));
      } catch {
        // A resposta continua disponível durante a visita.
      }
    }
    setAnswer(saved ?? selection);
    requestAnimationFrame(() => result.current?.focus());
  }

  return (
    <section className="panel daily-panel" aria-labelledby="daily-title">
      <h1 id="daily-title">Desafio diário</h1>
      <p>
        <time dateTime={date}>{date.split('-').reverse().join('/')}</time> · horário de São Paulo
      </p>
      <form onSubmit={submit}>
        <fieldset disabled={answer !== null}>
          <legend>{challenge.question}</legend>
          {challenge.groups.map(({ label, cards }) => (
            <div className="daily-group" key={label}>
              <span>{label}</span>
              <div className="daily-cards">
                {cards.map((card) => (
                  <MiniCard key={card} c={card} tone="plain" />
                ))}
              </div>
            </div>
          ))}
          {challenge.options.map((option, index) => (
            <label className="daily-option" key={option}>
              <input
                type="radio"
                name="answer"
                checked={(answer ?? selection) === index}
                onChange={() => setSelection(index)}
              />
              {option}
            </label>
          ))}
        </fieldset>
        {answer === null && (
          <button className="primary" disabled={selection === null}>
            Confirmar resposta
          </button>
        )}
      </form>
      {answer !== null && (
        <div className="daily-result" ref={result} tabIndex={-1} role="status">
          <h2>{answer === challenge.answer ? 'Você acertou!' : 'Resposta incorreta'}</h2>
          <p>
            Resposta certa: <strong>{challenge.options[challenge.answer]}</strong>
          </p>
          <p>{challenge.explanation}</p>
        </div>
      )}
    </section>
  );
}
