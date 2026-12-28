import { RULES, type GameState, type MonopolyPlayer, type PlayerId } from '../types/game';
import { charge, logMove, returnCard, update, currentPlayerId, type Result, type Rng } from './core';

export interface DiceRoll { die1: number; die2: number; total: number; isDouble: boolean }

export function makeRoll(die1: number, die2: number): DiceRoll {
  const valid = (d: number) => Number.isInteger(d) && d >= 1 && d <= RULES.DIE_SIDES;
  if (!valid(die1) || !valid(die2)) throw new RangeError('Cada d12 debe estar entre 1 y 12');
  return { die1, die2, total: die1 + die2, isDouble: die1 === die2 };
}

export const rollDice = (rng: Rng): DiceRoll =>
  makeRoll(1 + Math.floor(rng() * RULES.DIE_SIDES), 1 + Math.floor(rng() * RULES.DIE_SIDES));

export function advance(position: number, steps: number): { position: number; passedGo: boolean } {
  const next = position + steps;
  return { position: next % RULES.BOARD_SIZE, passedGo: next >= RULES.BOARD_SIZE };
}

export function sendToJail(p: MonopolyPlayer): void {
  p.position = RULES.JAIL_POSITION;
  p.inJail = true;
  p.jailTurns = 0;
  p.doublesStreak = 0;
}

function leaveJail(p: MonopolyPlayer): void {
  p.inJail = false;
  p.jailTurns = 0;
}

export interface MoveOutcome { state: GameState; moved: boolean; passedGo: boolean }

/** Aplica una tirada al jugador (cárcel, dobles, movimiento y sueldo de Salida). */
export function applyRoll(state: GameState, playerId: PlayerId, roll: DiceRoll): MoveOutcome {
  const s = structuredClone(state);
  const p = s.players[playerId]!;
  const stay = { state: s, moved: false, passedGo: false };

  if (p.inJail) {
    p.doublesStreak = 0; // salir de la cárcel no da turno extra
    if (!roll.isDouble) {
      p.jailTurns += 1;
      if (p.jailTurns < RULES.MAX_JAIL_ATTEMPTS) return stay;
      charge(s, playerId, null, RULES.JAIL_FINE, 'Multa de cárcel');
    }
    leaveJail(p);
  } else {
    p.doublesStreak = roll.isDouble ? p.doublesStreak + 1 : 0;
    if (p.doublesStreak >= RULES.MAX_DOUBLES) {
      sendToJail(p);
      return stay;
    }
  }

  const move = advance(p.position, roll.total);
  p.position = move.position;
  if (move.passedGo) {
    p.lapsCompleted += 1;
    p.digitalBalance += RULES.GO_SALARY;
    logMove(s, null, playerId, RULES.GO_SALARY, 'Sueldo de Salida');
  }
  return { state: s, moved: true, passedGo: move.passedGo };
}

/** Salir de la cárcel antes de tirar: pagando o con carta. */
export function leaveJailEarly(state: GameState, method: 'fine' | 'card'): Result {
  return update(state, (s) => {
    const p = s.players[currentPlayerId(s)]!;
    if (s.phase !== 'roll' || !p.inJail) return 'NOT_IN_JAIL_BEFORE_ROLL';
    if (method === 'card') {
      const i = p.heldCards.findIndex((c) => c.type === 'jailFree');
      if (i < 0) return 'NO_JAIL_CARD';
      returnCard(s, p.heldCards.splice(i, 1)[0]!.cardId);
    } else {
      if (p.digitalBalance < RULES.JAIL_FINE) return 'INSUFFICIENT_FUNDS';
      p.digitalBalance -= RULES.JAIL_FINE;
      logMove(s, p.id, null, RULES.JAIL_FINE, 'Multa de cárcel');
    }
    leaveJail(p);
  });
}
