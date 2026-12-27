import { RULES, type GameState, type PlayerId } from '../types/game';
import { fail, ok, resaleValue, type Result } from './core';
import { PROPERTY_BY_ID } from '../data/board';

/** Efectivo + propiedades + edificios (al 50%) + acciones + cuotas por cobrar − deudas. */
export function netWorth(s: GameState, id: PlayerId): number {
  const p = s.players[id]!;
  let total = p.digitalBalance;
  for (const propId of p.properties) {
    const def = PROPERTY_BY_ID[propId]!;
    const prop = s.properties[propId]!;
    total += def.price - (prop.isMortgaged ? def.mortgageValue : 0);
    total += resaleValue(def.buildingCost, prop.buildingLevel);
  }
  for (const i of p.investments) total += i.amountInvested;
  for (const l of p.loans) total -= l.remainingBalance;
  for (const a of Object.values(s.agreements)) {
    const plan = a.installments;
    if (a.status !== 'accepted' || !plan || (a.proposerId !== id && a.counterpartyId !== id)) continue;
    total += plan.debtorId === id ? -plan.remainingBalance : plan.remainingBalance;
  }
  for (const d of s.pendingPayments) if (d.debtorId === id) total -= d.amount;
  return total;
}

/** Votan las personas que siguen en juego; los bots no deciden. */
export const voters = (s: GameState): PlayerId[] =>
  s.turnOrder.filter((id) => !s.players[id]!.isBankrupt && !s.players[id]!.isBot);

const alive = (s: GameState) => s.turnOrder.filter((id) => !s.players[id]!.isBankrupt);

function finish(s: GameState): void {
  const best = Math.max(...alive(s).map((id) => netWorth(s, id)));
  s.winnerIds = alive(s).filter((id) => netWorth(s, id) === best);
  s.vote = null;
}

/** Sobre un borrador: cierra la votación si ya votaron todos. Termina solo con más de la mitad. */
export function resolveVote(s: GameState): void {
  if (!s.vote) return;
  const people = voters(s);
  if (people.some((id) => s.vote![id] === undefined)) return;
  const yes = people.filter((id) => s.vote![id]).length;
  if (!people.length || yes > people.length / 2) return finish(s);
  s.vote = null;
  s.voteAfter += RULES.REVOTE_EVERY;
}

export function castVote(state: GameState, playerId: PlayerId, end: boolean): Result {
  if (state.winnerIds || !state.vote) return fail('NO_VOTE');
  if (!voters(state).includes(playerId) || state.vote[playerId] !== undefined) return fail('CANNOT_VOTE');
  const s = structuredClone(state);
  s.vote![playerId] = end;
  resolveVote(s);
  return ok(s);
}

/** Sobre un borrador: ganador por quiebras, o abre la votación al pasar la ronda límite. */
export function checkWinner(s: GameState): void {
  if (alive(s).length === 1) {
    s.winnerIds = alive(s);
    s.vote = null;
  } else if (!s.vote && s.round > (s.voteAfter ?? RULES.MAX_ROUNDS)) {
    s.voteAfter ??= RULES.MAX_ROUNDS;
    s.vote = {};
    resolveVote(s); // sin personas en juego, termina
  }
}
