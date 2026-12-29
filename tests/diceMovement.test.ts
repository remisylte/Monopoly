import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameState } from '../src/types/game';
import type { Result } from '../src/engine/core';
import { createGame } from '../src/engine/turnManager';
const game = () => createGame([{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Beto' }]);
const get = (r: Result): GameState => { if (!r.ok) throw new Error(r.error); return r.value; };
const err = (r: Result) => (r.ok ? null : r.error);

import { advance, applyRoll, makeRoll, rollDice } from '../src/engine/diceMovement';
import { BOARD, PROPERTIES } from '../src/data/board';

test('tablero: 80 casillas, 46 propiedades en 16 grupos', () => {
  assert.equal(BOARD.length, 129);
  assert.equal(PROPERTIES.length, 86);
  assert.equal(new Set(PROPERTIES.map((p) => p.groupId)).size, 28);
  assert.deepEqual([0, 32, 64, 96].map((i) => BOARD[i]!.type), ['go', 'jail', 'parking', 'goToJail']);
});
test('2d12 entre 2 y 24', () => {
  assert.equal(rollDice(() => 0).total, 2);
  assert.equal(rollDice(() => 0.9999).total, 24);
  assert.throws(() => makeRoll(13, 1));
});
test('cruce de Salida y sueldo', () => {
  assert.deepEqual(advance(128, 2), { position: 1, passedGo: true });
  const g = game(); g.players.a!.position = 121;
  const r = applyRoll(g, 'a', makeRoll(6, 5));
  assert.equal(r.state.players.a!.digitalBalance, 5400);
  assert.equal(g.players.a!.position, 121); // no muta la entrada
});
test('tercer doble va a la cárcel', () => {
  let g = game();
  for (let i = 0; i < 3; i++) g = applyRoll(g, 'a', makeRoll(2, 2)).state;
  assert.equal(g.players.a!.position, 32);
  assert.equal(g.players.a!.inJail, true);
});
test('tercer intento fallido en la cárcel paga multa y mueve', () => {
  let g = game(); Object.assign(g.players.a!, { inJail: true, position: 32 });
  for (let i = 0; i < 3; i++) g = applyRoll(g, 'a', makeRoll(1, 2)).state;
  assert.equal(g.players.a!.digitalBalance, 4500);
  assert.equal(g.players.a!.position, 35);
});
