import { RULES } from '../../types/game';

export const READ_MS = 2400; // animación de los dados + 0.8 s para leerlos
export const STEP_MS = 270;
export const HOLD_MS = 700;
const GO_TO_JAIL = 60;

/** Casillas que recorre la ficha: paso a paso según los dados y salto final si una carta la mueve. */
export function walkPath(from: number, total: number, to: number, jailed: boolean): number[] {
  if (from === to) return [];
  if (jailed && to === RULES.JAIL_POSITION) {
    // Ir a la cárcel: solo camina si la tirada la llevó a otra casilla primero (p. ej. "Ir a la cárcel").
    if ((from + total) % RULES.BOARD_SIZE !== GO_TO_JAIL) return [to];
  }
  const steps = Array.from({ length: total }, (_, i) => (from + i + 1) % RULES.BOARD_SIZE);
  return steps[steps.length - 1] === to ? steps : [...steps, to];
}

export const walkMs = (total: number) => READ_MS + total * STEP_MS + HOLD_MS;
