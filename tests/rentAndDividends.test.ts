import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameState } from '../src/types/game';
import type { Result } from '../src/engine/core';
import { advanceMarket } from '../src/engine/market';
import { invest } from '../src/engine/transactionEngine';
import { createGame } from '../src/engine/turnManager';
const game = () => createGame([{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Beto' }]);
const get = (r: Result): GameState => { if (!r.ok) throw new Error(r.error); return r.value; };
const err = (r: Result) => (r.ok ? null : r.error);

import { calculateRent, payDividends, setMarketEvent, tickRentDiscounts } from '../src/engine/rentAndDividends';

test('descuento de renta y caducidad por vueltas', () => {
  let g = game(); g.properties['prop-01']!.ownerId = 'b';
  assert.equal(calculateRent(g, 'prop-01', 'a'), 14);
  g.rentDiscounts.push({ beneficiaryId: 'a', grantorId: 'b', propertyIds: ['prop-01'], rate: 0.5, lapsRemaining: 1 });
  assert.equal(calculateRent(g, 'prop-01', 'a'), 7);
  g = tickRentDiscounts(g, 'a');
  assert.equal(calculateRent(g, 'prop-01', 'a'), 14);
  g.properties['prop-01']!.isMortgaged = true;
  assert.equal(calculateRent(g, 'prop-01', 'a'), 0);
});
test('dividendo fijo del 2% sin pérdidas', () => {
  const g = game(); g.players.a!.investments = [{ companyId: 'TechCorp', amountInvested: 1000 }];
  assert.equal(payDividends(g, 'a').players.a!.digitalBalance, 5020);
});
test('la inversión sube y baja con el precio; hay tope por empresa', () => {
  const base = createGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], () => 0.5);
  assert.equal(base.marketHistory.TechCorp.length, 16);
  base.phase = 'strategicActions';
  const g = get(invest(base, 'TechCorp', 1000));
  assert.equal(invest(g, 'TechCorp', 1001).ok, false);
  const up = structuredClone(g); advanceMarket(up, () => 0.1);
  const down = structuredClone(g); advanceMarket(down, () => 0.9);
  assert.ok(up.players.a!.investments[0]!.amountInvested > 1000);
  assert.ok(down.players.a!.investments[0]!.amountInvested < 1000);
  assert.equal(down.players.a!.investments[0]!.paid, 1000);
  for (let i = 0; i < 6; i++) advanceMarket(up, () => 0.5);
  assert.equal(up.marketHistory.TechCorp.length, 20);
});

test('la inversión se vende sola a las 7 rondas y añadir no alarga el plazo', () => {
  let g = game(); g.phase = 'strategicActions';
  g = get(invest(g, 'InfraGlobal', 500));
  g.round = 4; g = get(invest(g, 'InfraGlobal', 500));
  assert.equal(g.players.a!.investments[0]!.sellAtRound, 8);
  g.round = 7; advanceMarket(g, () => 0.5);
  assert.equal(g.players.a!.investments.length, 1);
  g.round = 8; advanceMarket(g, () => 0.5);
  assert.equal(g.players.a!.investments.length, 0);
  assert.equal(g.players.a!.digitalBalance, 4000 + g.players.a!.lastSale!.amount);
});
