import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/engine/turnManager';
import { forgiveDebt } from '../src/engine/transactionEngine';
import { CARDS } from '../src/data/cards';

test('perdón de deuda: hasta $3,000 del banco y nada de rentas', () => {
  const g = createGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }]);
  const card = CARDS.find((c) => c.effects[0]![1] === 'debtForgiveness')!;
  g.players.a!.heldCards = [{ cardId: card.id, type: 'debtForgiveness', transferable: true }];
  g.pendingPayments = [{ debtorId: 'a', creditorId: null, amount: 1000 }, { debtorId: 'a', creditorId: 'b', amount: 400 }, { debtorId: 'a', creditorId: null, amount: 2500 }];
  const r = forgiveDebt(g);
  assert.ok(r.ok);
  assert.deepEqual(r.value.pendingPayments.map((d) => [d.creditorId, d.amount]), [['b', 400], [null, 500]]);
  assert.equal(r.value.players.a!.heldCards.length, 0);
});
