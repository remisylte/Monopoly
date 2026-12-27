import test from 'node:test';
import assert from 'node:assert/strict';
import * as rooms from '../src/online/rooms';
import { botStep } from '../src/engine/bot';

function memory() {
  const store: Record<string, rooms.Room> = {};
  return (uid: string): rooms.RoomAdapter => ({
    uid: () => uid,
    async transact(code, fn) {
      const next = fn(store[code] ? structuredClone(store[code]!) : null);
      if (next) store[code] = next;
      return !!next;
    },
    subscribe(code, cb) { cb(store[code] ?? null); return () => {}; },
  });
}
const read = (db: rooms.RoomAdapter, code: string) => { let r: rooms.Room | null = null; db.subscribe(code, (x) => (r = x)); return r as unknown as rooms.Room; };

test('sala: solo el anfitrión mueve bots y no hay jugadas duplicadas', async () => {
  const db = memory(); const host = db('h'); const guest = db('g');
  const code = (await rooms.createRoom(host, 'Ana', () => 0))!;
  assert.ok(await rooms.joinRoom(guest, code, 'Beto'));
  assert.equal(await rooms.addBot(guest, code, 'easy'), false);
  assert.ok(await rooms.addBot(host, code, 'hard'));
  assert.ok(await rooms.startGame(host, code, () => 0.5));
  const room = read(host, code);
  const g = rooms.readState(room)!;
  assert.equal(await rooms.submit(guest, code, room.version, g), false); // turno de Ana
  g.currentTurnIndex = 2; // pasa al bot
  assert.ok(await rooms.submit(host, code, room.version, g));
  const bot = read(host, code);
  assert.equal(await rooms.submit(guest, code, bot.version, g), false);
  assert.equal(await rooms.submit(host, code, room.version, g), false); // versión vieja
  assert.ok(await rooms.submit(host, code, bot.version, g));
});

test('partida completa solo entre bots', async () => {
  const db = memory()('h');
  const code = (await rooms.createRoom(db, 'x', () => 0))!;
  await rooms.addBot(db, code, 'easy'); await rooms.startGame(db, code, () => 0.5);
  let g = rooms.readState(read(db, code))!;
  Object.assign(g.players.p0!, { isBot: true, botDifficulty: 'normal' });
  let x = 7;
  const rng = () => (x = (x * 48271) % 2147483647) / 2147483647;
  for (let i = 0; !g.winnerIds; i++) {
    assert.ok(i < 60000, 'bloqueo');
    const r = botStep(g, rng)!;
    assert.ok(r.ok, r.ok ? '' : r.error);
    g = r.value;
  }
});

test('desconexión: relevo del anfitrión, bot temporal y regreso', async () => {
  const db = memory(); const host = db('h'); const guest = db('g');
  const code = (await rooms.createRoom(host, 'Ana', () => 0))!;
  await rooms.joinRoom(guest, code, 'Beto');
  await rooms.startGame(host, code, () => 0.5);
  const online = (ids: string[]) => guest.transact(code, (r) => ({ ...r!, online: Object.fromEntries(ids.map((i) => [i, true as const])) }));
  await online(['g']);
  assert.ok(await rooms.reconcile(guest, code));
  let room = read(guest, code);
  assert.equal(room.hostUid, 'g');
  assert.equal(rooms.readState(room)!.players.p0!.isBot, true);
  assert.deepEqual(rooms.controlled(room, 'g'), ['p0', 'p1']);
  await online(['g', 'h']);
  assert.ok(await rooms.reconcile(guest, code));
  room = read(host, code);
  assert.equal(rooms.readState(room)!.players.p0!.isBot, false);
  assert.deepEqual(rooms.controlled(room, 'h'), ['p0']);
});
