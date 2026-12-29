// Utilidades compartidas. Todo el motor es puro: nunca muta la entrada.
import { RULES, type GameState, type MonopolyPlayer, type PlayerId } from '../types/game';

export type Rng = () => number; // [0, 1)
export type Result<T = GameState> = { ok: true; value: T } | { ok: false; error: string };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = (error: string): Result<never> => ({ ok: false, error });
export const isAmount = (n: number): boolean => Number.isSafeInteger(n) && n > 0;
export const currentPlayerId = (s: GameState): PlayerId => s.turnOrder[s.currentTurnIndex]!;

/** Aplica cambios sobre una copia; si fn devuelve un error, no cambia nada. */
export function update(state: GameState, fn: (draft: GameState) => string | void): Result {
  if (state.winnerIds) return fail('GAME_OVER');
  if (state.vote) return fail('VOTING');
  const draft = structuredClone(state);
  const error = fn(draft);
  return error ? fail(error) : ok(draft);
}

export function changeScore(p: MonopolyPlayer, delta: number): void {
  const { MIN, MAX } = RULES.CREDIT;
  p.creditScore = Math.min(MAX, Math.max(MIN, p.creditScore + delta));
}

/** El jugador en turno debe dinero o tiene un alquiler sin resolver. */
export const isBlocked = (s: GameState): boolean =>
  s.rentDue !== null || s.pendingPayments.some((d) => d.debtorId === currentPlayerId(s));

export function addRecord(s: GameState, playerId: PlayerId, description: string, now = '', cardType?: string): void {
  s.players[playerId]!.history.push({ round: s.round, timestamp: now, description, ...(cardType ? { cardType } : {}) });
}

/** Las cartas usadas vuelven al fondo de su mazo ('ch-' Suerte, 'co-' Arca). */
export function returnCard(s: GameState, cardId: string): void {
  s.decks[cardId.startsWith('ch-') ? 'chance' : 'community'].push(cardId);
}

export const ALL_IN_DEBT = 1500;
/** Todo o Nada: deuda con el banco (préstamos y cobros pendientes) de $1,500 o más. */
export function allIn(s: GameState, id: PlayerId): boolean {
  const loans = s.players[id]!.loans.reduce((t, l) => t + l.remainingBalance, 0);
  const due = s.pendingPayments.reduce((t, d) => t + (d.debtorId === id && !d.creditorId ? d.amount : 0), 0);
  return loans + due >= ALL_IN_DEBT;
}

export function logMove(s: GameState, from: PlayerId | null, to: PlayerId | null, amount: number | null, label: string): void {
  s.moveSeq = (s.moveSeq ?? 0) + 1;
  s.moves = [...(s.moves ?? []), { id: s.moveSeq, from, to, amount, label }].slice(-30);
}

/** Cobro obligatorio sobre un borrador: paga o deja la deuda pendiente. */
export function charge(s: GameState, debtorId: PlayerId, creditorId: PlayerId | null, amount: number, label = 'Pago'): void {
  if (amount <= 0) return;
  const debtor = s.players[debtorId]!;
  if (debtor.digitalBalance < amount) {
    s.pendingPayments.push({ debtorId, creditorId, amount });
    return;
  }
  debtor.digitalBalance -= amount;
  if (creditorId) s.players[creditorId]!.digitalBalance += amount;
  logMove(s, debtorId, creditorId, amount, label);
}

export const PENTHOUSE = 7;
/** El Penthouse cuesta 3× el edificio. */
export const buildStepCost = (cost: number, toLevel: number): number => cost * (toLevel === PENTHOUSE ? 3 : 1);
/** Venta al banco: 50% de lo pagado. */
export const resaleValue = (cost: number, level: number): number =>
  (cost * (level + (level === PENTHOUSE ? 2 : 0))) * 0.5;
