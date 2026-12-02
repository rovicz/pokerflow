import { connection } from 'next/server';
import DailyChallenge from '../../src/features/daily-challenge/daily-challenge';

export const metadata = { title: 'Desafio diário | PokerFlow' };

export default async function ChallengePage() {
  await connection();
  return <DailyChallenge serverNow={Date.now()} />;
}
