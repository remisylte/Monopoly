// Lo que todos los jugadores pueden ver del turno. Nunca incluye cifras privadas.
import type { ActiveCard, Activity, GameState, PublicEvent } from '../types/game';
import { fail, update, type Result } from './core';

/** Sobre un borrador. */
export function publish(s: GameState, playerId: string, type: PublicEvent['type'], title: string, detail?: string): void {
  s.lastPublicEvent = { id: (s.lastPublicEvent?.id ?? 0) + 1, playerId, type, title, ...(detail ? { detail } : {}) };
}

export function setActivity(state: GameState, activity: Activity): Result {
  if ((state.currentActivity ?? 'idle') === activity) return fail('SAME_ACTIVITY');
  return update(state, (s) => { s.currentActivity = activity; });
}

export const activityLabel = (activity: Activity | undefined): string =>
  !activity || activity === 'idle' ? '' : activity === 'properties' ? 'está revisando sus propiedades…' : 'está pensando…';

/** Sobre un borrador. */
export function showCard(s: GameState, playerId: string, kind: ActiveCard['kind'], title: string, description: string): void {
  s.cardSeq = (s.cardSeq ?? 0) + 1;
  (s.activeCards ??= []).push({ id: s.cardSeq, playerId, playerName: s.players[playerId]!.name, kind, title, description });
}

export function dismissCard(state: GameState): Result {
  if (!state.activeCards?.length) return fail('NO_CARD');
  return update(state, (s) => { s.activeCards.shift(); });
}
