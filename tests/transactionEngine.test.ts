import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameState } from '../src/types/game';
import type { Result } from '../src/engine/core';
import { createGame } from '../src/engine/turnManager';
const game = () => createGame([{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Beto' }]);
const get = (r: Result): GameState => { if (!r.ok) throw new Error(r.error); return r.value; };
const err = (r: Result) => (r.ok ? null : r.error);

import type { TradeAgreement } from '../src/types/game';
import * as tx from '../src/engine/transactionEngine';

const empty = () => ({ money: 0, propertyIds: [] as string[], shares: [], cardIds: [] });
const strategic = () => { const g = game(); g.phase = 'strategicActions'; return g; };
const trade = (money: number): TradeAgreement => ({
  id: 't1', proposerId: 'a', counterpartyId: 'b', offered: { ...empty(), propertyIds: ['prop-01'] },
  requested: { ...empty(), money }, rentDiscounts: [], status: 'proposed', createdAtRound: 1,
});

test('tasa y límite según score', () => {
  assert.deepEqual([300, 500, 700, 900].map(tx.interestRate), [0.2, 0.1, 0.08, 0.04]);
  assert.deepEqual([399, 500, 700, 900].map(tx.creditLimit), [0, 5000, 7500, 10000]);
});
test('préstamo: límite, bloqueo e impago', () => {
  let g = get(tx.takeLoan(strategic(), 1000));
  assert.equal(g.players.a!.loans[0]!.remainingBalance, 1100);
  assert.equal(err(tx.takeLoan(g, 4000)), 'CREDIT_LIMIT');
  g.players.a!.lapsCompleted = 4;
  g = tx.checkDefaults(g, 'a');
  assert.equal(g.players.a!.creditScore, 400);
  g.players.a!.creditScore = 399;
  assert.equal(err(tx.takeLoan(g, 1)), 'CREDIT_LIMIT');
});
test('pagar sin haber dado una vuelta no sube el score', () => {
  const g = get(tx.takeLoan(strategic(), 100));
  const paid = get(tx.repayLoan(g, 'a-loan-1', 110));
  assert.equal(paid.players.a!.creditScore, 500);
});
test('hipoteca y levantamiento con 10%', () => {
  let g = game(); g.phase = 'manageProperties';
  tx.moveProperty(g, 'prop-01', 'a');
  g = get(tx.mortgage(g, 'prop-01'));
  assert.equal(g.players.a!.digitalBalance, 5090);
  g = get(tx.unmortgage(g, 'prop-01'));
  assert.equal(g.players.a!.digitalBalance, 4991);
});
test('casino: rangos, victoria, derrota y una apuesta por turno', () => {
  assert.deepEqual([899, 900, 1699, 1700].map((n) => tx.casinoTier(n)!.tier), ['low', 'medium', 'medium', 'high']);
  const g = strategic(); g.players.a!.position = 11;
  assert.equal(err(tx.placeBet(g, 99, () => 0)), 'INVALID_AMOUNT');
  const won = get(tx.placeBet(g, 100, () => 0));
  assert.equal(won.players.a!.digitalBalance, 5050);
  assert.equal(err(tx.placeBet(won, 100, () => 0)), 'ALREADY_BET');
  assert.equal(get(tx.placeBet(g, 100, () => 0.99)).players.a!.digitalBalance, 4900);
});
test('trueque: juego limpio, edificios y atomicidad', () => {
  const g = strategic(); tx.moveProperty(g, 'prop-01', 'a');
  assert.equal(err(tx.executeTrade(g, trade(10))), 'UNFAIR_TRADE');
  const done = get(tx.executeTrade(g, trade(150)));
  assert.equal(done.properties['prop-01']!.ownerId, 'b');
  assert.equal(done.players.a!.digitalBalance, 5150);
  g.properties['prop-02']!.buildingLevel = 1; // mismo grupo
  assert.equal(err(tx.executeTrade(g, trade(150))), 'SELL_BUILDINGS_FIRST');
  assert.equal(g.properties['prop-01']!.ownerId, 'a');
});
