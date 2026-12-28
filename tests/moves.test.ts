import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/engine/turnManager';
import { charge } from '../src/engine/core';

test('solo se registra el dinero que de verdad se paga', () => {
  const g = createGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }]);
  charge(g, 'a', 'b', 80, 'Renta');
  charge(g, 'a', 'b', 999999, 'Renta');
  assert.deepEqual(g.moves, [{ id: 1, from: 'a', to: 'b', amount: 80, label: 'Renta' }]);
});
