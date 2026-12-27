// Lo que todos los jugadores pueden ver del turno. Nunca incluye cifras privadas.
import type { Activity, GameState, PublicEvent } from '../types/game';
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
