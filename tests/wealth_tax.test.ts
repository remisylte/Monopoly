import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, playRoll } from '../src/engine/turnManager';
import { makeRoll } from '../src/engine/diceMovement';
import { BOARD } from '../src/data/board';
import { CARDS } from '../src/data/cards';

test('Impuesto al Patrimonio: pagan quienes tienen más de $1,000, incluidos los bots', () => {
  const g = createGame(['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, name: id })));
  const money = { a: 3000, b: 1001, c: 999, d: 1000, e: 5000 };
  for (const [id, n] of Object.entries(money)) g.players[id]!.digitalBalance = n;
  g.players.b!.isBot = g.players.c!.isBot = true;
  g.players.e!.isBankrupt = true;
  g.decks.community = [CARDS.find((c) => c.text.startsWith('Impuesto al Patrimonio'))!.id];
  g.players.a!.position = BOARD.find((s) => s.type === 'community')!.position - 3;
  const r = playRoll(g, () => 0.5, makeRoll(1, 2));
  assert.ok(r.ok);
  assert.deepEqual(Object.values(r.value.players).map((p) => p.digitalBalance), [2000, 1, 999, 1000, 5000]);
  assert.deepEqual(r.value.moves!.map((m) => [m.from, m.to, m.amount]), [['a', null, 1000], ['b', null, 1000]]);
  assert.equal(r.value.pendingPayments.length, 0);
});
