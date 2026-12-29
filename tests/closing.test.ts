import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameState, TradeAgreement } from '../src/types/game';
import type { Result, Rng } from '../src/engine/core';
import { createGame, endTurn, nextPhase, playRoll, resolveRent } from '../src/engine/turnManager';
import { leaveJailEarly, makeRoll } from '../src/engine/diceMovement';
import { dismissCard, setActivity } from '../src/engine/public';
import { castVote, netWorth } from '../src/engine/endGame';
import * as tx from '../src/engine/transactionEngine';
import { CARDS } from '../src/data/cards';
import { BOARD, PROPERTY_BY_ID } from '../src/data/board';

const game = () => createGame([{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Beto' }]);
const get = (r: Result): GameState => { if (!r.ok) throw new Error(r.error); return r.value; };
const err = (r: Result) => (r.ok ? null : r.error);
const rng = () => 0.5;
const empty = () => ({ money: 0, propertyIds: [] as string[], shares: [], cardIds: [] });
const own = (g: GameState, owner: string, ...ids: string[]) => ids.forEach((id) => tx.moveProperty(g, id, owner));
const plan = (): TradeAgreement => ({
  id: 't', proposerId: 'a', counterpartyId: 'b', offered: { ...empty(), propertyIds: ['prop-01'] },
  requested: empty(), rentDiscounts: [], status: 'proposed', createdAtRound: 1,
  installments: { debtorId: 'b', totalAmount: 100, installmentAmount: 50, remainingBalance: 100,
    interestRate: 0, dueLap: 3, collateralPropertyIds: [], defaultPenalty: 50 },
});

test('compra y construcción', () => {
  let g = get(playRoll(game(), rng, makeRoll(1, 2)));
  g = get(tx.buyProperty(g));
  assert.equal(g.players.a!.digitalBalance, 4800);
  own(g, 'a', 'prop-01', 'prop-03');
  g = get(nextPhase(g));
  g = get(tx.build(g, 'prop-02'));
  assert.equal(g.properties['prop-02']!.buildingLevel, 1);
  assert.equal(err(tx.mortgage(g, 'prop-01')), 'SELL_BUILDINGS_FIRST');
});
test('con deuda no se puede gastar', () => {
  const g = game(); g.phase = 'strategicActions';
  g.pendingPayments.push({ debtorId: 'a', creditorId: 'b', amount: 9000 });
  assert.equal(err(tx.invest(g, 'TechCorp', 100)), 'PENDING_PAYMENT');
});
test('bancarrota: el acreedor hereda y gana', () => {
  const g = game(); own(g, 'a', 'prop-01');
  g.players.a!.investments = [{ companyId: 'TechCorp', amountInvested: 300 }];
  g.pendingPayments.push({ debtorId: 'a', creditorId: 'b', amount: 9000 });
  const r = get(tx.declareBankruptcy(g));
  assert.equal(r.players.b!.digitalBalance, 10000);
  assert.equal(r.players.b!.investments[0]!.amountInvested, 300);
  assert.equal(r.properties['prop-01']!.ownerId, 'b');
  assert.deepEqual(r.winnerIds, ['b']);
  assert.equal(err(endTurn(r, rng)), 'GAME_OVER');
});
test('cuotas: proponer, aceptar, pagar e incumplir', () => {
  const g = game(); own(g, 'a', 'prop-01');
  const proposed = get(tx.proposeTrade(g, plan()));
  assert.equal(proposed.properties['prop-01']!.ownerId, 'a');
  const done = get(tx.respondTrade(proposed, 't', 'b', true));
  assert.equal(done.properties['prop-01']!.ownerId, 'b');
  done.players.b!.lapsCompleted = 4;
  assert.equal(tx.checkDefaults(done, 'b').players.b!.creditScore, 450);
  done.currentTurnIndex = 1;
  assert.equal(get(tx.payInstallment(done, 't', 100)).agreements.t!.status, 'completed');
});
test('bolsa: invertir y vender', () => {
  let g = game(); g.phase = 'strategicActions';
  g = get(tx.invest(g, 'BioHealth', 500));
  g = get(tx.divest(g, 'BioHealth', 500));
  assert.equal(g.players.a!.digitalBalance, 5000);
});
test('salir de la cárcel con carta la devuelve al mazo', () => {
  const g = game(); Object.assign(g.players.a!, { inJail: true, heldCards: [{ cardId: 'ch-5', type: 'jailFree', transferable: true }] });
  g.decks.chance = [];
  assert.deepEqual(get(leaveJailEarly(g, 'card')).decks.chance, ['ch-5']);
});
test('exención de renta', () => {
  const g = game(); own(g, 'b', 'prop-02');
  g.players.a!.heldCards.push({ cardId: 'ch-6', type: 'rentExemption', transferable: true });
  const r = get(playRoll(g, rng, makeRoll(1, 2)));
  assert.equal(err(nextPhase(r)), 'RENT_DUE');
  assert.equal(get(resolveRent(r, 'ch-6')).players.a!.digitalBalance, 5000);
  assert.equal(get(resolveRent(r)).players.a!.digitalBalance, 4984);
});
test('mazos de 33 y robo de carta', () => {
  assert.equal(CARDS.filter((c) => c.deck === 'chance').length, 33);
  const pos = BOARD.find((s) => s.type === 'chance')!.position;
  const g = game(); g.players.a!.position = pos - 3;
  const r = get(playRoll(g, rng, makeRoll(1, 2)));
  assert.equal(r.players.a!.history.length, 1);
});
test('evento en ronda 5 y victoria por patrimonio tras 20', () => {
  let g = game(); g.round = 4; g.currentTurnIndex = 1; Object.values(g.players).forEach((p) => (p.lapsCompleted = 4)); g.phase = 'strategicActions';
  g = get(endTurn(g, rng));
  assert.ok(g.market.activeEvent);
  assert.equal(g.market.eventEndsAtRound, 7);
  Object.assign(g, { round: 20, currentTurnIndex: 1, phase: 'strategicActions' });
  Object.values(g.players).forEach((p) => (p.lapsCompleted = 20));
  own(g, 'a', 'prop-01');
  g = get(endTurn(g, rng));
  assert.ok(netWorth(g, 'a') > netWorth(g, 'b'));
  assert.equal(g.winnerIds, null);
  assert.deepEqual(g.vote, {});
  assert.equal(err(playRoll(g, rng)), 'VOTING');
  // Empate 1 a 1: se sigue y se vuelve a votar 5 rondas después.
  const tie = get(castVote(get(castVote(g, 'a', true)), 'b', false));
  assert.equal(tie.vote, null);
  assert.equal(tie.voteAfter, 25);
  assert.deepEqual(get(castVote(get(castVote(g, 'a', true)), 'b', true)).winnerIds, ['a']);
});

// Partidas completas con decisiones simples: nada debe bloquearse ni quedar negativo.
test('simulación de 40 partidas', () => {
  for (let seed = 1; seed <= 40; seed++) {
    let x = seed;
    const random: Rng = () => (x = (x * 48271) % 2147483647) / 2147483647;
    let g = createGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }], random);
    let turns = 0;
    while (!g.winnerIds) {
      if (g.vote) {
        for (const id of ['a', 'b', 'c']) { const v = castVote(g, id, true); if (v.ok) g = v.value; }
        continue;
      }
      assert.ok(++turns < 6000, `bloqueo, semilla ${seed}`);
      // Deudas creadas por cartas de otros jugadores se saldan al empezar el turno.
      for (let r = tx.settleDebt(g); r.ok; r = tx.settleDebt(g)) g = r.value;
      if (g.pendingPayments.some((d) => d.debtorId === g.turnOrder[g.currentTurnIndex])) {
        g = get(tx.declareBankruptcy(g));
        if (!g.winnerIds) g = get(endTurn(g, random));
        continue;
      }
      g = get(playRoll(g, random));
      if (g.rentDue) g = get(resolveRent(g));
      const buy = tx.buyProperty(g); if (buy.ok) g = buy.value;
      g = get(nextPhase(get(nextPhase(g))));
      const inv = tx.invest(g, 'TechCorp', 200); if (inv.ok && random() < 0.3) g = inv.value;
      const bet = tx.placeBet(g, 100, random); if (bet.ok) g = bet.value;
      const settle = tx.settleDebt(g); if (settle.ok) g = settle.value;
      const id = g.turnOrder[g.currentTurnIndex]!;
      if (g.pendingPayments.some((d) => d.debtorId === id)) g = get(tx.declareBankruptcy(g));
      for (const p of Object.values(g.players)) assert.ok(Number.isInteger(p.digitalBalance) && p.digitalBalance >= 0, `saldo, semilla ${seed}`);
      if (!g.winnerIds) g = get(endTurn(g, random));
    }
  }
});

test('penthouse: costo 3x, renta de $10,000 en Tokio y venta al 50%', () => {
  let g = game(); own(g, 'a', 'prop-45', 'prop-46'); g.phase = 'manageProperties';
  g.players.a!.digitalBalance = 10000; g.properties['prop-46']!.buildingLevel = 6;
  g = get(tx.build(g, 'prop-46'));
  assert.equal(g.players.a!.digitalBalance, 8500);
  assert.equal(PROPERTY_BY_ID['prop-46']!.rentByLevel[7], 10000);
  assert.equal(get(tx.sellBuilding(g, 'prop-46')).players.a!.digitalBalance, 9250);
});
test('vender una carta sí, regalar propiedad por una carta no', () => {
  const g = game(); own(g, 'a', 'prop-01');
  g.players.a!.heldCards.push({ cardId: 'ch-5', type: 'jailFree', transferable: true });
  g.players.b!.heldCards.push({ cardId: 'ch-6', type: 'rentExemption', transferable: true });
  const sale = { ...plan(), installments: undefined, offered: { ...empty(), cardIds: ['ch-5'] }, requested: { ...empty(), money: 200 } };
  assert.equal(get(tx.executeTrade(g, sale)).players.b!.heldCards.length, 2);
  const gift = { ...sale, offered: { ...empty(), propertyIds: ['prop-01'] }, requested: { ...empty(), cardIds: ['ch-6'] } };
  assert.equal(err(tx.executeTrade(g, gift)), 'UNFAIR_TRADE');
});

test('mismo turno en cualquier orden, una sola tirada', () => {
  let g = get(tx.takeLoan(game(), 1000));
  g = get(tx.invest(g, 'TechCorp', 100));
  own(g, 'a', 'prop-01', 'prop-02', 'prop-03');
  g = get(tx.build(g, 'prop-01'));
  g = get(playRoll(g, rng, makeRoll(1, 2)));
  g = get(tx.takeLoan(g, 100));
  g = get(tx.build(g, 'prop-02'));
  assert.equal(err(playRoll(g, rng)), 'WRONG_PHASE');
});

test('avisos públicos: compra, rechazo, casino y actividad sin cifras', () => {
  let g = get(playRoll(game(), rng, makeRoll(1, 2)));
  g = get(tx.buyProperty(g));
  assert.match(g.lastPublicEvent!.title, /^Compró Cartagena por/);
  let s = get(playRoll(game(), rng, makeRoll(1, 2)));
  s = get(setActivity(s, 'bolsa'));
  s = get(endTurn(s, rng));
  assert.equal(s.lastPublicEvent!.type, 'skip');
  assert.equal(s.currentActivity, 'idle');
  s.phase = 'strategicActions'; s.players.b!.position = 11;
  s = get(tx.placeBet(s, 100, () => 0));
  assert.equal(s.lastPublicEvent!.detail, '🎉 Ganó');
  assert.equal(s.lastPublicEvent!.id, 2);
});

test('la ronda avanza cuando todos pasan por Salida', () => {
  let g = game(); g.players.a!.position = 126;
  g = get(playRoll(g, rng, makeRoll(2, 3)));
  assert.equal(g.round, 1); // falta b
  g = get(endTurn(g, rng));
  g.players.b!.position = 126;
  g = get(playRoll(g, rng, makeRoll(2, 3)));
  assert.equal(g.round, 2);
});
test('la carta queda visible para todos hasta que se cierra', () => {
  const g = game(); g.players.a!.position = BOARD.find((s) => s.type === 'chance')!.position - 3;
  const r = get(playRoll(g, rng, makeRoll(1, 2)));
  const card = r.activeCards[0]!;
  assert.deepEqual([card.kind, card.playerName], ['chance', 'Ana']);
  assert.equal(card.description, CARDS[0]!.text);
  assert.notEqual(get(dismissCard(r)).activeCards[0]?.id, card.id);
});
