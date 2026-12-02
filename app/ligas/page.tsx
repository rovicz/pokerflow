import LeaguePage from '../../src/features/private-leagues/league-page';

export const metadata = { title: 'Ligas privadas | PokerFlow' };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ id?: string | string[] }>;
}) {
  const { id } = await searchParams;
  return <LeaguePage id={typeof id === 'string' ? id : undefined} />;
}
