import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, endTurn, playRoll } from '../src/engine/turnManager';
import { makeRoll } from '../src/engine/diceMovement';
import { placeBet } from '../src/engine/transactionEngine';
import { advanceMarket } from '../src/engine/market';
import type { GameState } from '../src/types/game';

const game = () => createGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }]);
const ok = (r: ReturnType<typeof endTurn>): GameState => { assert.ok(r.ok); return r.value; };
/** A tira y cae en la posición 6 (de B) o en una casilla sin renta. */
const turn = (g: GameState, rent: boolean) => {
  g.currentTurnIndex = 0; g.phase = 'roll';
  g.players.a!.position = rent ? 3 : 45;
  return ok(endTurn(ok(playRoll(g, () => 0.5, makeRoll(1, 2))), () => 0.5));
};
const rival = () => {
  const g = game(); g.properties['prop-03']!.ownerId = 'b'; g.players.b!.properties = ['prop-03']; return g;
};

test('tregua: tras 2 turnos pagando, la siguiente renta cuesta la mitad y se gasta', () => {
  let g = turn(rival(), true);
  const rent = 5000 - g.players.a!.digitalBalance;
  g = turn(g, true);
  assert.equal(g.players.a!.truce, true);
  const before = g.players.a!.digitalBalance;
  g = turn(g, true);
  assert.equal(before - g.players.a!.digitalBalance, Math.ceil(rent / 2));
  assert.equal(g.players.a!.truce, false);
});

test('tregua: vence si el siguiente turno no paga renta', () => {
  let g = turn(turn(rival(), true), true);
  g.players.a!.position = 0;
  g = turn(g, false);
  assert.equal(g.players.a!.truce, false);
});

test('Todo o Nada: x3 en el Casino y caídas a la mitad desde $1,500 de deuda', () => {
  const g = game();
  g.pendingPayments.push({ debtorId: 'a', creditorId: null, amount: 1500 });
  assert.equal(ok(placeBet(g, 100, () => 0)).players.a!.digitalBalance, 5200);
  for (const p of Object.values(g.players)) p.investments = [{ companyId: 'NVDA', amountInvested: 1000, sellAtRound: 9 }];
  advanceMarket(g, () => 0.95);
  const [a, b] = [g.players.a!.investments[0]!.amountInvested, g.players.b!.investments[0]!.amountInvested];
  assert.ok(b < 1000 && a > b);
  g.pendingPayments[0]!.amount = 1499;
  assert.equal(ok(placeBet(g, 100, () => 0)).players.a!.digitalBalance < 5200, true);
});
