import { RULES, type GameState, type MarketEvent, type PlayerId, type PropertyId } from '../types/game';
import { PROPERTY_BY_ID } from '../data/board';
import { update, type Result, type Rng } from './core';

export function calculateRent(state: GameState, propertyId: PropertyId, payerId: PlayerId): number {
  const prop = state.properties[propertyId];
  const def = PROPERTY_BY_ID[propertyId];
  if (!prop || !def || !prop.ownerId || prop.ownerId === payerId || prop.isMortgaged) return 0;
  const owned = def.groupId === 'TR' ? Object.values(state.properties).filter((x) =>
    x.ownerId === prop.ownerId && !x.isMortgaged && x.propertyId.startsWith('tr-')).length : 0;
  const rent = def.rentByLevel[owned ? owned - 1 : prop.buildingLevel] ?? 0;
  // Los descuentos no se acumulan: aplica el mayor.
  const discount = state.rentDiscounts
    .filter((d) => d.beneficiaryId === payerId && d.grantorId === prop.ownerId &&
      d.lapsRemaining > 0 && d.propertyIds.includes(propertyId))
    .reduce((max, d) => Math.max(max, Math.min(d.rate, RULES.RENT_DISCOUNT.MAX_RATE)), 0);
  return Math.floor(rent * (1 - discount));
}

/** Se llama cuando el beneficiario cruza Salida. */
export function tickRentDiscounts(state: GameState, beneficiaryId: PlayerId): GameState {
  const s = structuredClone(state);
  for (const d of s.rentDiscounts) if (d.beneficiaryId === beneficiaryId) d.lapsRemaining -= 1;
  s.rentDiscounts = s.rentDiscounts.filter((d) => d.lapsRemaining > 0);
  return s;
}

export function setMarketEvent(state: GameState, event: MarketEvent, rounds: number): Result {
  const valid =
    event.type === 'boom' ? event.modifier >= 0.2 && event.modifier <= 0.5 :
    event.type === 'crisis' ? event.modifier >= -0.4 && event.modifier <= -0.2 :
    event.techBonus === RULES.TECH_INNOVATION_BONUS;
  return update(state, (s) => {
    if (!valid || !Number.isInteger(rounds) || rounds < 1) return 'INVALID_MARKET_EVENT';
    s.market = { activeEvent: event, eventEndsAtRound: s.round + rounds };
  });
}

/** Dividendo fijo y pequeño sobre el valor actual. Ganar o perder de verdad depende del precio. */
export function payDividends(state: GameState, playerId: PlayerId, _rng?: Rng): GameState {
  const s = structuredClone(state);
  const p = s.players[playerId]!;
  for (const inv of p.investments) p.digitalBalance += Math.round(inv.amountInvested * RULES.DIVIDEND_RATE);
  return s;
}

export function randomMarketEvent(rng: Rng, forced?: string): MarketEvent {
  const kind = forced ?? ['boom', 'crisis', 'tech'][Math.floor(rng() * 3)];
  const size = () => Math.round(rng() * 100) / 100;
  if (kind === 'boom') return { type: 'boom', modifier: Math.round((0.2 + size() * 0.3) * 100) / 100 };
  if (kind === 'crisis') return { type: 'crisis', modifier: -Math.round((0.2 + size() * 0.2) * 100) / 100 };
  return { type: 'techInnovation', techBonus: RULES.TECH_INNOVATION_BONUS };
}
