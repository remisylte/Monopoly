import { allIn } from './core';
// Bolsa: cada ronda el precio de cada empresa sube o baja, y con él lo invertido.
// La probabilidad de subir cambia poco a poco (hay rachas, que pueden girar).
import { COMPANIES, RULES, type CompanyId, type GameState, type MarketEvent } from '../types/game';
import type { Rng } from './core';

export const HISTORY_SIZE = 20;
const IDS = Object.keys(COMPANIES) as CompanyId[];
/** Máximo que puede moverse cada empresa en una ronda. */
export const SWING: Record<CompanyId, number> = { TechCorp: 0.25, BioHealth: 0.14, InfraGlobal: 0.06, NVDA: 0.22 };
const round2 = (n: number) => Math.round(n * 100) / 100;

function change(id: CompanyId, up: boolean, event: MarketEvent | null, rng: Rng): number {
  let rate = SWING[id] * (0.2 + 0.8 * rng()) * (up ? 1 : -1);
  if (event?.type === 'boom' && up) rate *= 1 + event.modifier;
  if (event?.type === 'crisis') rate *= up ? 1 + event.modifier : 1 - event.modifier; // cae más, sube menos
  if (event?.type === 'techInnovation' && id === 'TechCorp') rate += event.techBonus;
  return rate;
}

/** Sobre un borrador: una vela por empresa y revalorización de todas las inversiones. */
export function advanceMarket(s: GameState, rng: Rng): void {
  s.marketHistory ??= { TechCorp: [], BioHealth: [], InfraGlobal: [], NVDA: [] }; // partidas antiguas
  s.marketOdds ??= { TechCorp: 0.5, BioHealth: 0.5, InfraGlobal: 0.5, NVDA: 0.5 };
  s.marketHistory.NVDA ??= []; // salas creadas antes de NVIDIA
  s.marketOdds.NVDA ??= 0.5;
  for (const id of IDS) {
    const before = s.marketOdds[id];
    // Deriva al azar, con tendencia a volver al 50%.
    const odds = Math.min(0.75, Math.max(0.25, before + (rng() - 0.5) * 0.3 + (0.5 - before) * 0.2));
    s.marketOdds[id] = odds;
    const rate = change(id, rng() < odds, s.market.activeEvent, rng);

    const list = s.marketHistory[id];
    const open = list[list.length - 1]?.close ?? 100;
    const close = Math.max(1, round2(open * (1 + rate)));
    const wick = SWING[id] * 0.3;
    list.push({ open, close, high: round2(Math.max(open, close) * (1 + rng() * wick)), low: round2(Math.min(open, close) * (1 - rng() * wick)) });
    if (list.length > HISTORY_SIZE) list.shift();

    for (const p of Object.values(s.players)) {
      // Todo o Nada: las caídas pesan la mitad y las subidas suman 5 puntos.
      const own = allIn(s, p.id) ? (rate < 0 ? rate / 2 : rate + 0.05) : rate;
      for (const inv of p.investments) if (inv.companyId === id) inv.amountInvested = Math.round(inv.amountInvested * (1 + own));
    }
  }
  // Tras 7 rondas se vende sola, al precio que tenga.
  for (const p of Object.values(s.players)) {
    p.investments = p.investments.filter((inv) => {
      inv.sellAtRound ??= s.round + RULES.INVESTMENT_ROUNDS;
      if (s.round < inv.sellAtRound) return inv.amountInvested > 0;
      p.digitalBalance += inv.amountInvested;
      p.lastSale = { round: s.round, companyId: inv.companyId, amount: inv.amountInvested, gain: inv.amountInvested - (inv.paid ?? inv.amountInvested) };
      return false;
    });
  }
}
