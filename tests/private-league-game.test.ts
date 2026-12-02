import { beforeEach, expect, jest, test } from '@jest/globals';
import type { GameState, Room } from '../src/poker/game-types.ts';
import { publicPlayerUid } from '../src/poker/seat.ts';

type OpenStore = typeof import('../src/server/room-store.ts').openRoomStore;
type Store = ReturnType<OpenStore>;
const openRoomStore = jest.fn<OpenStore>();
const leagueId = '11111111-1111-4111-8111-111111111111';
const owner = 'owner';
const guest = 'guest';
const other = 'other';
const ownerToken = 'a'.repeat(64);
const guestToken = 'b'.repeat(64);
const guestNewToken = 'c'.repeat(64);
const otherToken = 'd'.repeat(64);
const spectatorToken = 'e'.repeat(64);
let viewer: string | null = owner;
let row: { code: string; state: GameState; version: number } | null;

jest.doMock('../src/server/room-store.ts', () => ({
  ...jest.requireActual<typeof import('../src/server/room-store.ts')>(
    '../src/server/room-store.ts',
  ),
  openRoomStore,
}));
jest.doMock('../src/server/room-notify.ts', () => ({
  roomChannel: () => undefined,
  notifyRoom: jest.fn(),
}));
jest.doMock('../src/server/stats-recorder.ts', () => ({ persistHandStats: jest.fn() }));
jest.doMock('../src/lib/supabase/server.ts', () => ({
  createServerSupabase: async () => ({
    auth: { getUser: async () => ({ data: { user: viewer ? { id: viewer } : null } }) },
    from: () => ({
      select: () => ({
        eq: () => ({
          single: async () => ({ data: { display_name: viewer } }),
        }),
      }),
    }),
  }),
}));
jest.doMock('../src/server/private-leagues.ts', () => ({
  ...jest.requireActual<typeof import('../src/server/private-leagues.ts')>(
    '../src/server/private-leagues.ts',
  ),
  getLeagueAccess: async (id: string, userId: string) =>
    id === leagueId && userId !== 'outsider' ? { id, owner_id: owner } : null,
}));
const { POST } = jest.requireActual<typeof import('../app/api/game/route.ts')>(
  '../app/api/game/route.ts',
);

beforeEach(() => {
  row = null;
  viewer = owner;
  openRoomStore.mockReturnValue({
    create: async (code, state) => {
      row = { code, state: structuredClone(state), version: 0 };
      return true;
    },
    read: async (code) => (row?.code === code ? structuredClone(row) : null),
    update: async (code, version, state) => {
      if (!row || row.code !== code || row.version !== version) return false;
      row = { code, version: version + 1, state: structuredClone(state) };
      return true;
    },
    deleteStale: jest.fn<Store['deleteStale']>(),
  });
});

function send(token: string, op: string, extra = {}) {
  return POST(
    new Request('http://localhost/api/game', {
      method: 'POST',
      body: JSON.stringify({ token, op, code: row?.code, version: row?.version, ...extra }),
    }),
  );
}

async function startOfficial(withOther = false) {
  expect((await send(ownerToken, 'create', { leagueId })).status).toBe(200);
  viewer = guest;
  expect((await send(guestToken, 'join')).status).toBe(200);
  if (withOther) {
    viewer = other;
    expect((await send(otherToken, 'join')).status).toBe(200);
  }
  viewer = owner;
  expect((await send(ownerToken, 'start')).status).toBe(200);
}

test('mesa oficial exige o dono, restringe membros e vincula cada assento ao usuário autenticado', async () => {
  viewer = guest;
  expect((await send(guestToken, 'create', { leagueId })).status).toBe(403);
  viewer = owner;
  expect((await send(ownerToken, 'create', { leagueId, bots: 1 })).status).toBe(400);
  expect((await send(ownerToken, 'create', { leagueId })).status).toBe(200);
  expect((await send(ownerToken, 'add_bot')).status).toBe(400);
  viewer = null;
  expect((await send(guestToken, 'join')).status).toBe(401);
  viewer = 'outsider';
  expect((await send(guestToken, 'join')).status).toBe(403);
  viewer = guest;
  expect((await send(ownerToken, 'state')).status).toBe(403);
  expect((await send(guestToken, 'join')).status).toBe(200);
  expect((await send(guestNewToken, 'join')).status).toBe(409);
  viewer = owner;
  expect((await send(ownerToken, 'start')).status).toBe(200);
  viewer = guest;
  const recovered = await send(guestNewToken, 'recover');
  expect(recovered.status).toBe(200);
  const { state } = (await recovered.json()) as Room;
  expect(state.leagueId).toBe(leagueId);
  expect(state).not.toHaveProperty('league');
  expect(state.players.find((p) => !p.self)?.cards).toEqual([-1, -1]);
  expect((await send(guestToken, 'state')).status).toBe(403);
  viewer = other;
  const watched = (await (await send(spectatorToken, 'join')).json()) as Room;
  expect(watched.state.role).toBe('spectator');
  expect(watched.state.players.every((p) => p.cards.every((card) => card === -1))).toBe(true);
  expect(watched.state.spectators[0]).not.toHaveProperty('userId');
});

test.each(['action', 'timeout', 'leave', 'vote_kick'])(
  'encerramento oficial por %s preserva o identificador e os participantes',
  async (op) => {
    await startOfficial(op === 'vote_kick');
    const s = row!.state;
    const encounterId = s.league!.encounterId;
    if (op === 'vote_kick') {
      // Um terceiro membro já eliminado ainda pode participar da votação.
      const voter = s.players.find((p) => p.id === otherToken)!;
      s.players[0].stack += voter.stack + voter.total;
      voter.stack = voter.total = voter.bet = 0;
      voter.fold = true;
      viewer = other;
      const vote = { targetUid: publicPlayerUid(guestToken), vote: 'yes' };
      expect((await send(otherToken, 'vote_kick', vote)).status).toBe(200);
      viewer = owner;
      expect((await send(ownerToken, 'vote_kick', vote)).status).toBe(200);
    } else if (op === 'leave') {
      viewer = guest;
      expect((await send(guestToken, 'leave')).status).toBe(200);
    } else {
      // River sem aposta pendente. O jogador B está all-in, e o A ganha no showdown.
      s.phase = 'river';
      s.board = [0, 15, 29, 43, 11];
      s.players[0].cards = [12, 18];
      s.players[1].cards = [5, 22];
      s.players[0].bet = s.players[1].bet = s.current = 0;
      s.players[0].total = s.players[1].total = 1990;
      s.players[0].stack = 20;
      s.players[1].stack = 0;
      s.turn = 0;
      s.deadline = Date.now() + (op === 'timeout' ? -1 : 60000);
      viewer = owner;
      expect(
        (await send(ownerToken, op === 'timeout' ? 'state' : 'action', { type: 'check' })).status,
      ).toBe(200);
    }
    const settled = row!.state;
    expect(settled.phase).toBe('settled');
    expect(settled.league?.encounterId).toBe(encounterId);
    expect(settled.league?.participants).toEqual(
      op === 'vote_kick' ? [owner, guest, other] : [owner, guest],
    );
    expect(
      settled.players.filter((p) => p.stack > 0 && !p.left && !p.kicked).map((p) => p.userId),
    ).toEqual([owner]);
    viewer = owner;
    expect((await send(ownerToken, 'rematch')).status).toBe(400);
  },
);
