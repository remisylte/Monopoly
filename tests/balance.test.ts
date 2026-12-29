import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/engine/turnManager';
import { calculateRent } from '../src/engine/rentAndDividends';
import { placeBet } from '../src/engine/transactionEngine';

const game = () => createGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }]);

test('renta de transportes: $75 con 1, $600 con 8 y $1,200 con 16; las hipotecas no cuentan', () => {
  const g = game();
  const rent = (n: number) => {
    for (let i = 1; i <= 16; i++) g.properties[`tr-${i}`]!.ownerId = i <= n ? 'a' : null;
    return calculateRent(g, 'tr-1', 'b');
  };
  assert.deepEqual([1, 8, 16].map(rent), [75, 600, 1200]);
  g.properties['tr-16']!.isMortgaged = true;
  assert.equal(calculateRent(g, 'tr-1', 'b'), 1125);
});

test('se puede apostar con pagos pendientes, pero solo con el saldo disponible', () => {
  const g = game();
  g.players.a!.digitalBalance = 300;
  g.pendingPayments.push({ debtorId: 'a', creditorId: null, amount: 900 });
  const bet = placeBet(g, 300, () => 0);
  assert.ok(bet.ok && bet.value.players.a!.digitalBalance > 300);
  assert.equal(placeBet(g, 301, () => 0).ok, false);
});
