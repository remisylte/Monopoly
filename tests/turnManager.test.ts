import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameState } from '../src/types/game';
import type { Result } from '../src/engine/core';
import { createGame } from '../src/engine/turnManager';
const game = () => createGame([{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Beto' }]);
const get = (r: Result): GameState => { if (!r.ok) throw new Error(r.error); return r.value; };
const err = (r: Result) => (r.ok ? null : r.error);

import { endTurn, nextPhase, playRoll } from '../src/engine/turnManager';
import { makeRoll } from '../src/engine/diceMovement';

const rng = () => 0.5;
test('cuatro fases, cambio de jugador y ronda', () => {
  let g = game();
  assert.equal(err(endTurn(g, rng)), 'MUST_ROLL');
  for (const expected of ['b', 'a']) {
    g = get(playRoll(g, rng, makeRoll(1, 2)));
    g = get(nextPhase(get(nextPhase(g))));
    assert.equal(g.phase, 'strategicActions');
    g = get(endTurn(g, rng));
    assert.equal(g.turnOrder[g.currentTurnIndex], expected);
  }
  assert.equal(g.round, 1); // nadie ha pasado por Salida todavía
});
test('dobles repiten turno', () => {
  const g = get(endTurn(get(playRoll(game(), rng, makeRoll(1, 1))), rng));
  assert.equal(g.currentTurnIndex, 0);
});
test('renta impagable bloquea el fin del turno', () => {
  const g = game();
  g.properties['prop-02']!.ownerId = 'b';
  g.players.a!.digitalBalance = 0;
  const r = get(playRoll(g, rng, makeRoll(1, 2)));
  assert.equal(r.pendingPayments.length, 1);
  assert.equal(err(endTurn(r, rng)), 'PENDING_PAYMENT');
});

test('guarda la última tirada y rollId crece aunque se repita', () => {
  let g = get(playRoll(game(), rng, makeRoll(1, 2)));
  assert.deepEqual(g.lastRoll, { die1: 1, die2: 2, total: 3, isDoubles: false, playerId: 'a', rollId: 1 });
  g = get(endTurn(g, rng));
  g = get(playRoll(g, rng, makeRoll(1, 2)));
  assert.equal(g.lastRoll!.playerId, 'b');
  assert.equal(g.lastRoll!.rollId, 2);
});
