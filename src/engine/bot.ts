// Bot sencillo: una acción por llamada. null = no le toca a ningún bot.
import type { BotDifficulty, GameState, TradeBundle } from '../types/game';
import { BOARD, PROPERTY_BY_ID } from '../data/board';
import { currentPlayerId, type Result, type Rng } from './core';
import { dismissCard } from './public';
import * as turn from './turnManager';
import * as tx from './transactionEngine';

/** Dinero que intenta conservar y cuánto exige para aceptar un trato. */
const PROFILE: Record<BotDifficulty, { reserve: number; demand: number }> = {
  easy: { reserve: 1500, demand: 0.8 }, normal: { reserve: 800, demand: 1 }, hard: { reserve: 400, demand: 1.2 },
};
const value = (b: TradeBundle) => b.money + b.cardIds.length * 150 +
  b.propertyIds.reduce((t, id) => t + PROPERTY_BY_ID[id]!.price, 0) + b.shares.reduce((t, s) => t + s.amountInvested, 0);

export function botStep(g: GameState, rng: Rng): Result | null {
  if (g.winnerIds || g.vote) return null;
  const card = g.activeCards?.[0];
  if (card && g.players[card.playerId]!.isBot) return dismissCard(g);
  for (const a of Object.values(g.agreements)) {
    const bot = g.players[a.counterpartyId]!;
    if (a.status !== 'proposed' || !bot.isBot) continue;
    // Rechaza cuotas: no sabe evaluarlas.
    const accept = !a.installments && value(a.offered) >= value(a.requested) * PROFILE[bot.botDifficulty ?? 'normal'].demand;
    const answer = tx.respondTrade(g, a.id, bot.id, accept);
    return answer.ok ? answer : tx.respondTrade(g, a.id, bot.id, false);
  }
  const p = g.players[currentPlayerId(g)]!;
  if (!p.isBot) return null;
  const { reserve } = PROFILE[p.botDifficulty ?? 'normal'];
  if (p.isBankrupt) return turn.endTurn(g, rng);

  if (g.pendingPayments.some((d) => d.debtorId === p.id)) {
    const tries = [
      () => tx.settleDebt(g),
      ...p.investments.map((i) => () => tx.divest(g, i.companyId, i.amountInvested)),
      ...p.properties.map((id) => () => tx.sellBuilding(g, id)),
      ...p.properties.map((id) => () => tx.mortgage(g, id)),
    ];
    for (const attempt of tries) {
      const r = attempt();
      if (r.ok) return r;
    }
    return tx.declareBankruptcy(g);
  }
  if (g.rentDue) {
    for (const c of p.heldCards) {
      const r = turn.resolveRent(g, c.cardId);
      if (r.ok) return r;
    }
    return turn.resolveRent(g);
  }
  if (g.phase === 'roll') return turn.playRoll(g, rng);
  if (g.phase === 'resolveSquare') {
    const id = BOARD[p.position]!.propertyId;
    if (id && p.digitalBalance - PROPERTY_BY_ID[id]!.price >= reserve) {
      const r = tx.buyProperty(g);
      if (r.ok) return r;
    }
    const skipped = tx.declineProperty(g);
    return skipped.ok ? skipped : turn.nextPhase(g);
  }
  if (g.phase === 'manageProperties') {
    for (const id of p.properties) {
      const r = tx.build(g, id);
      if (r.ok && r.value.players[p.id]!.digitalBalance >= reserve) return r;
    }
    return turn.nextPhase(g);
  }
  return turn.endTurn(g, rng);
}
