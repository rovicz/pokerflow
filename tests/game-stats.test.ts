import { jest, test } from '@jest/globals';
import assert from 'node:assert/strict';
import { act, start } from '../src/poker/engine.ts';
import { publicPlayerUid } from '../src/poker/seat.ts';
import type { GameState } from '../src/poker/game-types.ts';
import type { StatDelta } from '../src/poker/leaderboard.ts';

type OpenStore = typeof import('../src/server/room-store.ts').openRoomStore;
type Store = ReturnType<OpenStore>;
const openRoomStore = jest.fn<OpenStore>();
const persistHandStats = jest.fn<(deltas: StatDelta[]) => Promise<void>>();

jest.doMock('../src/server/room-store.ts', () => ({
  ...jest.requireActual<typeof import('../src/server/room-store.ts')>(
    '../src/server/room-store.ts',
  ),
  openRoomStore,
}));
jest.doMock('../src/server/stats-recorder.ts', () => ({ persistHandStats }));
jest.doMock('../src/server/room-notify.ts', () => ({
  roomChannel: () => undefined,
  notifyRoom: jest.fn(),
}));
const { POST } = jest.requireActual<typeof import('../app/api/game/route.ts')>(
  '../app/api/game/route.ts',
);

test('API grava estatísticas uma vez para ação, timeout, saída e expulsão', async () => {
  const code = 'ABCDEF012345';
  for (const op of ['action', 'state', 'leave', 'vote_kick']) {
    const players = Array.from({ length: op === 'vote_kick' ? 3 : 2 }, (_, i) => ({
      id: String(i + 1).repeat(64),
      userId: String(i + 1),
      name: 'Jogador ' + i,
      stack: 2000,
      cards: [],
      bet: 0,
      total: 0,
    }));
    const state: GameState = {
      host: players[0].id,
      players,
      initial: 2000,
      phase: 'waiting',
      board: [],
      result: [],
      hand: 0,
      dealer: -1,
      turn: -1,
      sb: 10,
      bb: 20,
      seconds: 30,
    };
    start(state);
    if (op === 'state') state.deadline = Date.now() - 1;
    if (op === 'vote_kick') act(state, players[state.turn].id, 'fold');
    const target = players[state.turn];
    let row = { code, state, version: 0 };
    let conflicts = 0;
    persistHandStats.mockClear();
    openRoomStore.mockReturnValue({
      create: jest.fn<Store['create']>(),
      deleteStale: jest.fn<Store['deleteStale']>(),
      read: async () => structuredClone(row),
      update: async (_code, version, state) => {
        if (version !== row.version) {
          conflicts++;
          return false;
        }
        row = { code, state: structuredClone(state), version: version + 1 };
        return true;
      },
    });
    const send = (token: string, extra = {}) =>
      POST(
        new Request('http://localhost/api/game', {
          method: 'POST',
          body: JSON.stringify({ code, op, token, version: 0, type: 'fold', ...extra }),
        }),
      );
    if (op === 'vote_kick') {
      const voters = players.filter((p) => p.id !== target.id);
      const vote = { targetUid: publicPlayerUid(target.id), vote: 'yes' };
      assert.equal((await send(voters[0].id, vote)).status, 200);
      assert.equal(persistHandStats.mock.calls.length, 0);
      assert.equal((await send(voters[1].id, vote)).status, 200);
    } else if (op === 'action') {
      const responses = await Promise.all([send(target.id), send(target.id)]);
      assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
      assert.equal(conflicts, 1);
    } else {
      assert.equal((await send(target.id)).status, 200);
    }
    assert.equal(row.state.phase, 'settled');
    assert.equal(persistHandStats.mock.calls.length, 1);
    assert.equal(persistHandStats.mock.calls[0][0].length, players.length);
    for (const entry of persistHandStats.mock.calls[0][0])
      assert.equal(entry.settledAt, row.state.history?.at(-1)?.at);
  }
});
