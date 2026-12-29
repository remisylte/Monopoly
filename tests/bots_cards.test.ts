import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, playRoll } from '../src/engine/turnManager';
import { makeRoll } from '../src/engine/diceMovement';
import { BOARD } from '../src/data/board';
import { CARDS } from '../src/data/cards';

function aporte(setup: (g: ReturnType<typeof createGame>) => void) {
  const g = createGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'Bot 1' }, { id: 'c', name: 'Bot 2' }]);
  g.players.b!.isBot = g.players.c!.isBot = true;
  g.decks.community = [CARDS.find((c) => c.text.startsWith('Ronda de Aporte'))!.id];
  g.players.a!.position = BOARD.find((s) => s.type === 'community')!.position - 3;
  setup(g);
  const r = playRoll(g, () => 0.5, makeRoll(1, 2));
  assert.ok(r.ok);
  return r.value;
}

test('Ronda de Aporte: los bots con saldo pagan $150', () => {
  const s = aporte(() => {});
  assert.deepEqual(['a', 'b', 'c'].map((id) => s.players[id]!.digitalBalance), [5300, 4850, 4850]);
});

test('Ronda de Aporte: un bot sin saldo hipoteca y paga en el momento', () => {
  const s = aporte((g) => {
    g.players.b!.digitalBalance = 100;
    g.properties['prop-01']!.ownerId = 'b';
    g.players.b!.properties = ['prop-01'];
    g.players.c!.digitalBalance = 0;
  });
  assert.equal(s.properties['prop-01']!.isMortgaged, true);
  assert.equal(s.players.a!.digitalBalance, 5150);
  assert.deepEqual(s.pendingPayments, [{ debtorId: 'c', creditorId: 'a', amount: 150 }]);
  assert.equal(s.currentTurnIndex, 0);
});
