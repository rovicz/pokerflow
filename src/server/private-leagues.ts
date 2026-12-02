import { createHash } from 'node:crypto';
import { createAdminSupabase } from './supabase-admin.ts';

export const leagueIdPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
export const invitePattern = /^[a-f0-9]{64}$/;

export function hashLeagueInvite(invite: string) {
  return createHash('sha256').update(invite).digest('hex');
}

export function leagueDatabase() {
  return process.env.SUPABASE_URL ? createAdminSupabase() : null;
}

export async function getLeagueAccess(leagueId: string, userId: string) {
  const db = leagueDatabase();
  if (!db) throw Error('O serviço de ligas está indisponível.');
  const { data, error } = await db
    .from('private_league_members')
    .select('private_leagues!inner(id, name, owner_id)')
    .eq('league_id', leagueId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw Error('Não foi possível consultar a liga.');
  return (data?.private_leagues ?? null) as unknown as {
    id: string;
    name: string;
    owner_id: string | null;
  } | null;
}
