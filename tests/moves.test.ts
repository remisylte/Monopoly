import { advanceMarket } from '../src/engine/market';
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

test('NVDA se mueve con el mercado, también en salas anteriores', () => {
  const g = createGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }]);
  delete (g.marketHistory as Partial<typeof g.marketHistory>).NVDA;
  delete (g.marketOdds as Partial<typeof g.marketOdds>).NVDA;
  g.players.a!.investments = [{ companyId: 'NVDA', amountInvested: 1000, sellAtRound: 9 }];
  advanceMarket(g, () => 0.9);
  assert.equal(g.marketHistory.NVDA.length, 1);
  assert.notEqual(g.players.a!.investments[0]!.amountInvested, 1000);
});
