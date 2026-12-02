import { randomBytes } from 'node:crypto';
import { createServerSupabase } from '../../../src/lib/supabase/server.ts';
import { allow } from '../../../src/server/rate-limit.ts';
import {
  getLeagueAccess,
  hashLeagueInvite,
  invitePattern,
  leagueDatabase,
  leagueIdPattern,
} from '../../../src/server/private-leagues.ts';

const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

async function context() {
  const db = leagueDatabase();
  const auth = await createServerSupabase();
  if (!db || !auth) return reply({ error: 'Ligas indisponíveis no momento.' }, 503);
  const {
    data: { user },
  } = await auth.auth.getUser();
  if (!user) return reply({ error: 'Entre na sua conta para acessar ligas.' }, 401);
  return { db, userId: user.id };
}

export async function GET(request: Request) {
  try {
    const ctx = await context();
    if (ctx instanceof Response) return ctx;
    const { db, userId } = ctx;
    const id = new URL(request.url).searchParams.get('id');
    if (id === null) {
      const { data, error } = await db
        .from('private_league_members')
        .select('private_leagues!inner(id, name)')
        .eq('user_id', userId);
      if (error) throw error;
      return reply({ leagues: data.map((row) => row.private_leagues) });
    }
    if (!leagueIdPattern.test(id)) return reply({ error: 'Liga inválida.' }, 400);
    const league = await getLeagueAccess(id, userId);
    if (!league) return reply({ error: 'Liga indisponível para esta conta.' }, 404);
    const [standings, results] = await Promise.all([
      db.rpc('private_league_standings', { p_league: id }),
      db
        .from('private_league_results')
        .select('encounter_id, winner_name, participants, finished_at')
        .eq('league_id', id)
        .order('finished_at', { ascending: false })
        .limit(50),
    ]);
    if (standings.error || results.error) throw standings.error ?? results.error;
    return reply({
      league: { id: league.id, name: league.name, isOwner: league.owner_id === userId },
      standings: standings.data,
      results: results.data,
    });
  } catch {
    return reply({ error: 'Não foi possível carregar a liga agora.' }, 503);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await context();
    if (ctx instanceof Response) return ctx;
    const { db, userId } = ctx;
    if (!allow('leagues:' + userId, 20, 60_000))
      return reply({ error: 'Aguarde para tentar novamente.' }, 429);
    const body = await request.json().catch(() => null);
    if (body?.op === 'create') {
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (!name || name.length > 60)
        return reply({ error: 'Digite um nome de até 60 caracteres.' }, 400);
      const { data, error } = await db.rpc('create_private_league', {
        p_user: userId,
        p_name: name,
      });
      if (error) throw error;
      return reply({ id: data }, 201);
    }
    if (body?.op === 'join' && typeof body.invite === 'string' && invitePattern.test(body.invite)) {
      const { data, error } = await db.rpc('join_private_league', {
        p_user: userId,
        p_invite_hash: hashLeagueInvite(body.invite),
      });
      if (error) throw error;
      return data
        ? reply({ id: data })
        : reply({ error: 'Este convite é inválido ou foi substituído.' }, 404);
    }
    if (body?.op === 'rotate' && typeof body.id === 'string' && leagueIdPattern.test(body.id)) {
      const invite = randomBytes(32).toString('hex');
      const { data, error } = await db
        .from('private_leagues')
        .update({ invite_hash: hashLeagueInvite(invite) })
        .eq('id', body.id)
        .eq('owner_id', userId)
        .select('id')
        .maybeSingle();
      if (error) throw error;
      return data
        ? reply({ invite })
        : reply({ error: 'Somente o dono pode gerar um convite.' }, 403);
    }
    return reply({ error: 'Dados da liga inválidos.' }, 400);
  } catch {
    return reply({ error: 'Não foi possível atualizar a liga agora.' }, 503);
  }
}
