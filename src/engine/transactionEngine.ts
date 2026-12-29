import {
  RULES, type CompanyId, type GameState, type MonopolyPlayer, type PlayerId,
  type PropertyId, type TradeAgreement, type TradeBundle,
} from '../types/game';
import { checkWinner } from './endGame';
import { publish } from './public';
import { BOARD, PROPERTIES, PROPERTY_BY_ID } from '../data/board';
import { allIn, logMove, addRecord, changeScore, currentPlayerId, fail, isAmount, isBlocked, returnCard, update, buildStepCost, resaleValue, type Result, type Rng } from './core';

const me = (s: GameState) => s.players[currentPlayerId(s)]!;
const inDebt = (s: GameState) => s.pendingPayments.some((d) => d.debtorId === currentPlayerId(s));
const group = (id: PropertyId) => PROPERTIES.filter((p) => p.groupId === PROPERTY_BY_ID[id]!.groupId);

// ---------- Préstamos ----------
export function interestRate(score: number): number {
  let rate: number = RULES.BASE_INTEREST_RATE;
  if (score > 600) rate -= 0.02 * Math.floor((score - 600) / 100);
  if (score < 500) rate += 0.05 * Math.floor((500 - score) / 100);
  return Math.round(rate * 100) / 100;
}

/** $5,000 hasta score 599; +$1,250 por cada 100 puntos sobre 500, máximo $10,000. */
export function creditLimit(score: number): number {
  if (score < RULES.CREDIT.BLOCK_BELOW) return 0;
  const { BASE, MAX } = RULES.LOAN_LIMIT;
  return score < 600 ? BASE : Math.min(MAX, BASE + Math.floor((score - 500) / 100) * 1250);
}

export function takeLoan(state: GameState, amount: number): Result {
  return update(state, (s) => {
    if (!isAmount(amount)) return 'INVALID_AMOUNT';
    const p = me(s);
    const debt = p.loans.reduce((sum, l) => sum + l.remainingBalance, 0);
    if (debt + amount > creditLimit(p.creditScore)) return 'CREDIT_LIMIT';
    const rate = interestRate(p.creditScore);
    p.loans.push({
      loanId: `${p.id}-loan-${p.loans.length + 1}`,
      principalAmount: amount,
      remainingBalance: Math.round(amount * (1 + rate)),
      interestRate: rate,
      dueLap: p.lapsCompleted + RULES.LOAN_TERM_LAPS,
      status: 'active',
    });
    p.digitalBalance += amount;
  });
}

export function repayLoan(state: GameState, loanId: string, amount: number, who?: PlayerId): Result {
  return update(state, (s) => {
    const p = who ? s.players[who]! : me(s);
    const loan = p.loans.find((l) => l.loanId === loanId);
    if (!loan || loan.status === 'paid') return 'LOAN_NOT_FOUND';
    if (!isAmount(amount) || amount > loan.remainingBalance) return 'INVALID_AMOUNT';
    if (amount > p.digitalBalance) return 'INSUFFICIENT_FUNDS';
    p.digitalBalance -= amount;
    loan.remainingBalance -= amount;
    if (loan.remainingBalance > 0) return;
    // Bonus solo si pasó al menos una vuelta: evita pedir y devolver en bucle.
    const heldOneLap = p.lapsCompleted > loan.dueLap - RULES.LOAN_TERM_LAPS;
    if (loan.status === 'active' && p.lapsCompleted <= loan.dueLap && heldOneLap) {
      changeScore(p, RULES.CREDIT.ON_TIME);
    }
    loan.status = 'paid';
  });
}

/** Marca préstamos y cuotas vencidos. Llamar al cruzar Salida. */
export function checkDefaults(state: GameState, debtorId: PlayerId): GameState {
  const s = structuredClone(state);
  const p = s.players[debtorId]!;
  for (const loan of p.loans) {
    if (loan.status === 'active' && p.lapsCompleted > loan.dueLap) {
      loan.status = 'defaulted';
      changeScore(p, RULES.CREDIT.DEFAULT);
    }
  }
  for (const a of Object.values(s.agreements)) {
    const plan = a.installments;
    if (!plan || plan.debtorId !== debtorId || a.status !== 'accepted' || p.lapsCompleted <= plan.dueLap) continue;
    a.status = 'defaulted';
    changeScore(p, -plan.defaultPenalty);
    const creditorId = a.proposerId === debtorId ? a.counterpartyId : a.proposerId;
    for (const id of plan.collateralPropertyIds) {
      const prop = s.properties[id]!;
      if (prop.ownerId !== debtorId) continue;
      for (const g of group(id)) {
        const other = s.properties[g.id]!;
        if (other.ownerId !== debtorId) continue;
        p.digitalBalance += resaleValue(g.buildingCost, other.buildingLevel);
        other.buildingLevel = 0;
      }
      moveProperty(s, id, creditorId);
    }
  }
  return s;
}

export function payInstallment(state: GameState, agreementId: string, amount: number): Result {
  return update(state, (s) => {
    if (isBlocked(s)) return 'PENDING_PAYMENT';
    const a = s.agreements[agreementId];
    const plan = a?.installments;
    if (!a || !plan || a.status !== 'accepted' || plan.debtorId !== currentPlayerId(s)) return 'NOT_YOUR_PLAN';
    if (!isAmount(amount) || amount > plan.remainingBalance) return 'INVALID_AMOUNT';
    const debtor = me(s);
    if (amount > debtor.digitalBalance) return 'INSUFFICIENT_FUNDS';
    const creditorId = a.proposerId === debtor.id ? a.counterpartyId : a.proposerId;
    debtor.digitalBalance -= amount;
    s.players[creditorId]!.digitalBalance += amount;
    plan.remainingBalance -= amount;
    logMove(s, debtor.id, creditorId, amount, 'Cuota');
    if (plan.remainingBalance === 0) a.status = 'completed';
  });
}

// ---------- Propiedades ----------
export function moveProperty(s: GameState, id: PropertyId, toId: PlayerId | null): void {
  const prop = s.properties[id]!;
  if (prop.ownerId) {
    const from = s.players[prop.ownerId]!;
    from.properties = from.properties.filter((x) => x !== id);
  }
  prop.ownerId = toId;
  if (toId) s.players[toId]!.properties.push(id);
}

export function buyProperty(state: GameState): Result {
  return update(state, (s) => {
    const p = me(s);
    if (isBlocked(s)) return 'PENDING_PAYMENT';
    const id = BOARD[p.position]!.propertyId;
    if (s.phase === 'roll' || !id) return 'CANNOT_BUY_HERE';
    if (s.properties[id]!.ownerId) return 'ALREADY_OWNED';
    const { price } = PROPERTY_BY_ID[id]!;
    if (p.digitalBalance < price) return 'INSUFFICIENT_FUNDS';
    p.digitalBalance -= price;
    moveProperty(s, id, p.id);
    publish(s, p.id, 'buy', `Compró ${PROPERTY_BY_ID[id]!.name} por $${price}`);
  });
}

/** Deja constancia de que no se compra la casilla actual. */
export function declineProperty(state: GameState): Result {
  return update(state, (s) => (s.phase === 'roll' || !noteSkip(s) ? 'NOTHING_TO_DECLINE' : undefined));
}

export function noteSkip(s: GameState): boolean {
  const p = me(s);
  const id = BOARD[p.position]!.propertyId;
  if (!id || s.properties[id]!.ownerId || p.isBankrupt) return false;
  const title = `Decidió no comprar ${PROPERTY_BY_ID[id]!.name}`;
  const last = s.lastPublicEvent;
  if (last?.type === 'skip' && last.playerId === p.id && last.title === title) return false;
  publish(s, p.id, 'skip', title);
  return true;
}

export function build(state: GameState, id: PropertyId): Result {
  return update(state, (s) => {
    const p = me(s);
    const prop = s.properties[id];
    const def = PROPERTY_BY_ID[id];
    if (isBlocked(s)) return 'PENDING_PAYMENT';
    if (def?.groupId === 'TR') return 'NO_BUILD';
    if (!prop || !def || prop.ownerId !== p.id) return 'NOT_OWNER';
    if (group(id).some((g) => s.properties[g.id]!.ownerId !== p.id || s.properties[g.id]!.isMortgaged)) return 'INCOMPLETE_GROUP';
    if (prop.buildingLevel >= def.rentByLevel.length - 1) return 'MAX_LEVEL';
    const cost = buildStepCost(def.buildingCost, prop.buildingLevel + 1);
    if (p.digitalBalance < cost) return 'INSUFFICIENT_FUNDS';
    p.digitalBalance -= cost;
    prop.buildingLevel += 1;
  });
}

export function sellBuilding(state: GameState, id: PropertyId): Result {
  return update(state, (s) => {
    const prop = s.properties[id];
    if (!prop || prop.ownerId !== currentPlayerId(s) || prop.buildingLevel === 0) return 'NOTHING_TO_SELL';
    const { buildingCost } = PROPERTY_BY_ID[id]!;
    me(s).digitalBalance += resaleValue(buildingCost, prop.buildingLevel) - resaleValue(buildingCost, prop.buildingLevel - 1);
    prop.buildingLevel -= 1;
  });
}

export function mortgage(state: GameState, id: PropertyId): Result {
  return update(state, (s) => {
    const prop = s.properties[id];
    if (!prop || prop.ownerId !== currentPlayerId(s) || prop.isMortgaged) return 'CANNOT_MORTGAGE';
    if (group(id).some((g) => s.properties[g.id]!.buildingLevel > 0)) return 'SELL_BUILDINGS_FIRST';
    prop.isMortgaged = true;
    me(s).digitalBalance += PROPERTY_BY_ID[id]!.mortgageValue;
  });
}

export function unmortgage(state: GameState, id: PropertyId): Result {
  return update(state, (s) => {
    const prop = s.properties[id];
    if (isBlocked(s)) return 'PENDING_PAYMENT';
    if (!prop || prop.ownerId !== currentPlayerId(s) || !prop.isMortgaged) return 'NOT_MORTGAGED';
    // En enteros para evitar errores de coma flotante.
    const cost = Math.ceil((PROPERTY_BY_ID[id]!.mortgageValue * Math.round((1 + RULES.UNMORTGAGE_SURCHARGE) * 100)) / 100);
    if (me(s).digitalBalance < cost) return 'INSUFFICIENT_FUNDS';
    me(s).digitalBalance -= cost;
    prop.isMortgaged = false;
  });
}

// ---------- Deudas pendientes y bancarrota ----------
export function settleDebt(state: GameState): Result {
  return update(state, (s) => {
    const i = s.pendingPayments.findIndex((d) => d.debtorId === currentPlayerId(s));
    const debt = s.pendingPayments[i];
    if (!debt) return 'NO_DEBT';
    if (me(s).digitalBalance < debt.amount) return 'INSUFFICIENT_FUNDS';
    me(s).digitalBalance -= debt.amount;
    if (debt.creditorId) s.players[debt.creditorId]!.digitalBalance += debt.amount;
    s.pendingPayments.splice(i, 1);
    logMove(s, debt.debtorId, debt.creditorId, debt.amount, 'Deuda pagada');
  });
}

export function declareBankruptcy(state: GameState, now = ''): Result {
  return update(state, (s) => {
    const p = me(s);
    const debt = s.pendingPayments.find((d) => d.debtorId === p.id);
    if (!debt) return 'NO_DEBT';
    const heir = debt.creditorId ? s.players[debt.creditorId]! : null;
    let cash = p.digitalBalance;
    for (const id of [...p.properties]) {
      const prop = s.properties[id]!;
      cash += resaleValue(PROPERTY_BY_ID[id]!.buildingCost, prop.buildingLevel);
      prop.buildingLevel = 0;
      if (!heir) prop.isMortgaged = false;
      moveProperty(s, id, heir?.id ?? null);
    }
    if (heir) {
      heir.digitalBalance += cash;
      for (const inv of p.investments) addShares(heir, inv.companyId, inv.amountInvested, inv.sellAtRound ?? s.round + RULES.INVESTMENT_ROUNDS);
      heir.heldCards.push(...p.heldCards);
    } else {
      for (const c of p.heldCards) returnCard(s, c.cardId);
    }
    for (const loan of p.loans) {
      if (loan.status === 'paid') continue;
      loan.status = 'defaulted';
      loan.remainingBalance = 0;
    }
    closeAgreements(s, p.id, heir?.id ?? null);
    Object.assign(p, { digitalBalance: 0, investments: [], heldCards: [], isBankrupt: true, doublesStreak: 0 });
    s.pendingPayments = s.pendingPayments.filter((d) => d.debtorId !== p.id);
    s.rentDiscounts = s.rentDiscounts.filter((d) => d.beneficiaryId !== p.id && d.grantorId !== p.id);
    addRecord(s, p.id, 'Bancarrota', now);
    checkWinner(s);
  });
}

/** Cuotas del quebrado se anulan; las que le debían pasan al heredero o se cancelan. */
function closeAgreements(s: GameState, bankruptId: PlayerId, heirId: PlayerId | null): void {
  for (const a of Object.values(s.agreements)) {
    const plan = a.installments;
    if (a.status !== 'accepted' || !plan || (a.proposerId !== bankruptId && a.counterpartyId !== bankruptId)) continue;
    if (plan.debtorId === bankruptId) a.status = 'defaulted';
    else if (!heirId || heirId === plan.debtorId) a.status = 'completed';
    else if (a.proposerId === bankruptId) a.proposerId = heirId;
    else a.counterpartyId = heirId;
  }
}

// ---------- Bolsa ----------
export function invest(state: GameState, companyId: CompanyId, amount: number): Result {
  return update(state, (s) => {
    const p = me(s);
    if (isBlocked(s)) return 'PENDING_PAYMENT';
    if (!isAmount(amount)) return 'INVALID_AMOUNT';
    if (amount > p.digitalBalance) return 'INSUFFICIENT_FUNDS';
    const held = p.investments.find((i) => i.companyId === companyId)?.amountInvested ?? 0;
    if (held + amount > RULES.MAX_INVESTMENT) return 'INVESTMENT_CAP';
    p.digitalBalance -= amount;
    addShares(p, companyId, amount, s.round + RULES.INVESTMENT_ROUNDS);
  });
}

export function divest(state: GameState, companyId: CompanyId, amount: number): Result {
  return update(state, (s) => {
    const p = me(s);
    if (!isAmount(amount) || !removeShares(p, companyId, amount)) return 'INVALID_AMOUNT';
    p.digitalBalance += amount;
  });
}

/** Al sumar a una posición se conserva la fecha de venta más próxima. */
function addShares(p: MonopolyPlayer, companyId: CompanyId, amount: number, sellAt: number): void {
  const inv = p.investments.find((i) => i.companyId === companyId);
  if (inv) { inv.amountInvested += amount; inv.paid = (inv.paid ?? 0) + amount; inv.sellAtRound = Math.min(inv.sellAtRound ?? sellAt, sellAt); }
  else p.investments.push({ companyId, amountInvested: amount, paid: amount, sellAtRound: sellAt });
}

function removeShares(p: MonopolyPlayer, companyId: CompanyId, amount: number): boolean {
  const inv = p.investments.find((i) => i.companyId === companyId);
  if (!inv || inv.amountInvested < amount) return false;
  if (inv.paid !== undefined) inv.paid = Math.round(inv.paid * (1 - amount / inv.amountInvested));
  inv.amountInvested -= amount;
  p.investments = p.investments.filter((i) => i.amountInvested > 0);
  return true;
}

// ---------- Casino ----------
export const casinoTier = (amount: number) =>
  RULES.CASINO.TIERS.find((t) => amount >= t.min && amount <= t.max);

/** El multiplicador es el pago total: con 1.5x, apostar 100 devuelve 150. */
export function placeBet(state: GameState, amount: number, rng: Rng): Result {
  return update(state, (s) => {
    const p = me(s);
    // Con deudas o pagos pendientes también se puede apostar: es la oportunidad de salvarse.
    if (s.casinoUsedThisTurn) return 'ALREADY_BET';
    const tier = casinoTier(amount);
    if (!tier || !isAmount(amount)) return 'INVALID_AMOUNT';
    if (amount > p.digitalBalance) return 'INSUFFICIENT_FUNDS';
    p.digitalBalance -= amount;
    const won = rng() < winChance(s, tier.probability);
    if (won) p.digitalBalance += Math.floor(amount * (allIn(s, p.id) ? 3 : tier.multiplier));
    logMove(s, won ? null : p.id, won ? p.id : null, null, won ? 'Casino: ganó' : 'Casino: perdió');
    publish(s, p.id, 'casino', 'Apostó en el Casino', won ? '🎉 Ganó' : 'Perdió');
    s.casinoUsedThisTurn = true;
  });
}

/** +10% en casilla de Casino; +5% por cada $1,000 de deuda (máx. +20%). Tope 75%. */
export function winChance(s: GameState, base: number): number {
  const p = me(s);
  const debt = p.loans.reduce((t, l) => t + l.remainingBalance, 0) +
    s.pendingPayments.filter((d) => d.debtorId === p.id).reduce((t, d) => t + d.amount, 0);
  const square = BOARD[p.position]!.type === 'casino' ? 0.1 : 0;
  return Math.min(0.75, base + square + Math.min(0.2, Math.floor(debt / 1000) * 0.05));
}

// ---------- Deudas con el banco ----------
export function forgiveDebt(state: GameState): Result {
  return update(state, (s) => {
    const p = me(s);
    const c = p.heldCards.findIndex((x) => x.type === 'debtForgiveness');
    if (c < 0) return 'CARD_NOT_USABLE';
    // El tope se reparte: primero los cobros pendientes del banco y luego los préstamos.
    let left: number = RULES.DEBT_FORGIVENESS_CAP;
    const take = (owed: number) => { const n = Math.min(owed, left); left -= n; return n; };
    for (const d of s.pendingPayments) if (d.debtorId === p.id && !d.creditorId) d.amount -= take(d.amount);
    s.pendingPayments = s.pendingPayments.filter((d) => d.amount > 0);
    for (const loan of p.loans) {
      if (loan.remainingBalance <= 0) continue;
      loan.remainingBalance -= take(loan.remainingBalance);
      if (!loan.remainingBalance) loan.status = 'paid';
    }
    if (left === RULES.DEBT_FORGIVENESS_CAP) return 'NO_DEBT';
    returnCard(s, p.heldCards.splice(c, 1)[0]!.cardId);
  });
}

/** Remontada: una vez por partida, $5,000 si tienes menos de $500 y deudas con el banco. */
export const canRescue = (s: GameState): boolean => {
  const p = me(s);
  return !p.rescued && !p.isBankrupt && p.digitalBalance < 500 &&
    (p.loans.some((l) => l.remainingBalance > 0) || s.pendingPayments.some((d) => d.debtorId === p.id && !d.creditorId));
};
export function rescue(state: GameState): Result {
  return update(state, (s) => {
    if (!canRescue(s)) return 'NOT_ELIGIBLE';
    me(s).rescued = true;
    me(s).digitalBalance += 5000;
    logMove(s, null, me(s).id, 5000, 'Rescate');
    publish(s, me(s).id, 'pay', `🛟 ${me(s).name} recibió un rescate de $5000`);
  });
}

// ---------- Negociación ----------
const bundleValue = (b: TradeBundle) =>
  b.money + b.propertyIds.reduce((v, id) => {
    return v + (PROPERTY_BY_ID[id]?.price ?? 0);
  }, 0) + b.shares.reduce((v, i) => v + i.amountInvested, 0);

function checkBundle(s: GameState, ownerId: PlayerId, b: TradeBundle): string | void {
  const p = s.players[ownerId]!;
  if (b.money !== 0 && !isAmount(b.money)) return 'INVALID_AMOUNT';
  if (b.money > p.digitalBalance) return 'INSUFFICIENT_FUNDS';
  if (b.money > 0 && s.pendingPayments.some((d) => d.debtorId === ownerId)) return 'PENDING_PAYMENT';
  if (new Set(b.propertyIds).size !== b.propertyIds.length || new Set(b.cardIds).size !== b.cardIds.length) return 'DUPLICATE_ITEM';
  for (const id of b.propertyIds) {
    if (s.properties[id]?.ownerId !== ownerId) return 'NOT_OWNER';
    if (group(id).some((g) => s.properties[g.id]!.buildingLevel > 0)) return 'SELL_BUILDINGS_FIRST';
    const pledged = Object.values(s.agreements).some(
      (a) => a.status === 'accepted' && a.installments?.collateralPropertyIds.includes(id));
    if (pledged) return 'PROPERTY_IS_COLLATERAL';
  }
  for (const id of b.cardIds) if (!p.heldCards.some((c) => c.cardId === id && c.transferable)) return 'CARD_NOT_TRANSFERABLE';
}

function transfer(s: GameState, fromId: PlayerId, toId: PlayerId, b: TradeBundle): string | void {
  const from = s.players[fromId]!;
  const to = s.players[toId]!;
  from.digitalBalance -= b.money;
  to.digitalBalance += b.money;
  for (const id of b.propertyIds) moveProperty(s, id, toId);
  for (const sh of b.shares) {
    const sellAt = from.investments.find((i) => i.companyId === sh.companyId)?.sellAtRound ?? s.round + RULES.INVESTMENT_ROUNDS;
    if (!isAmount(sh.amountInvested) || !removeShares(from, sh.companyId, sh.amountInvested)) return 'INVALID_SHARES';
    addShares(to, sh.companyId, sh.amountInvested, sellAt);
  }
  for (const id of b.cardIds) to.heldCards.push(...from.heldCards.splice(from.heldCards.findIndex((c) => c.cardId === id), 1));
}

/** Ejecuta un acuerdo que ambas partes ya aceptaron. Atómico. */
export function executeTrade(state: GameState, a: TradeAgreement): Result {
  return update(state, (s) => {
    const other = s.players[a.counterpartyId];
    if (a.proposerId !== currentPlayerId(s) || !other || other.isBankrupt || a.counterpartyId === a.proposerId) return 'INVALID_PARTIES';
    if (s.agreements[a.id]) return 'DUPLICATE_AGREEMENT';
    const error = checkBundle(s, a.proposerId, a.offered) ?? checkBundle(s, a.counterpartyId, a.requested);
    if (error) return error;

    const parties = [a.proposerId, a.counterpartyId];
    const plan = a.installments;
    if (plan) {
      const laps = plan.dueLap - (s.players[plan.debtorId]?.lapsCompleted ?? 0);
      if (!parties.includes(plan.debtorId) || !isAmount(plan.totalAmount) || plan.remainingBalance !== plan.totalAmount ||
          laps < 1 || laps > 5 || plan.defaultPenalty < 50 || plan.defaultPenalty > 100) return 'INVALID_INSTALLMENTS';
    }
    for (const d of a.rentDiscounts) {
      if (!parties.includes(d.grantorId) || !parties.includes(d.beneficiaryId) || d.grantorId === d.beneficiaryId ||
          !(d.rate > 0 && d.rate <= RULES.RENT_DISCOUNT.MAX_RATE) || !Number.isInteger(d.lapsRemaining) ||
          d.lapsRemaining < 1 || d.lapsRemaining > RULES.RENT_DISCOUNT.MAX_LAPS) return 'INVALID_DISCOUNT';
    }

    // Juego limpio: sin regalos ni ventas por menos de la mitad del valor.
    let given = bundleValue(a.offered);
    let received = bundleValue(a.requested);
    if (plan) {
      if (plan.debtorId === a.proposerId) given += plan.totalAmount;
      else received += plan.totalAmount;
    }
    const hasExtras = a.rentDiscounts.length + a.offered.cardIds.length + a.requested.cardIds.length > 0;
    const unfair = Math.min(given, received) < Math.max(given, received) * RULES.FAIR_TRADE_MIN_RATIO;
    // Una carta sola puede venderse o cambiarse, pero no sirve para llevarse propiedades.
    const [low, lowId, high] = given <= received
      ? [a.offered, a.proposerId, a.requested] : [a.requested, a.counterpartyId, a.offered];
    if (Math.min(given, received) === 0) {
      const givesDiscount = a.rentDiscounts.some((d) => d.grantorId === lowId);
      const sellsCard = low.cardIds.length > 0 && high.propertyIds.length === 0;
      const bothCardsOrEmpty = Math.max(given, received) === 0 && low.cardIds.length > 0 && high.cardIds.length > 0;
      if (!bothCardsOrEmpty && !sellsCard && !(givesDiscount && high.propertyIds.length === 0)) return 'UNFAIR_TRADE';
    } else if (unfair && !hasExtras) return 'UNFAIR_TRADE';

    const moved = transfer(s, a.proposerId, a.counterpartyId, a.offered) ?? transfer(s, a.counterpartyId, a.proposerId, a.requested);
    if (moved) return moved;
    if (plan?.collateralPropertyIds.some((id) => s.properties[id]?.ownerId !== plan.debtorId)) return 'INVALID_COLLATERAL';
    s.rentDiscounts.push(...structuredClone(a.rentDiscounts));
    s.agreements[a.id] = { ...structuredClone(a), status: plan ? 'accepted' : 'completed' };
  });
}

// ---------- Propuesta y respuesta ----------
export function proposeTrade(state: GameState, a: TradeAgreement): Result {
  const check = executeTrade(state, a);
  if (!check.ok) return check;
  return update(state, (s) => {
    s.agreements[a.id] = { ...structuredClone(a), status: 'proposed' };
  });
}

export function respondTrade(state: GameState, id: string, responderId: PlayerId, accept: boolean): Result {
  const a = state.agreements[id];
  if (!a || a.status !== 'proposed' || a.counterpartyId !== responderId) return fail('NO_PROPOSAL');
  if (!accept) return update(state, (s) => { s.agreements[id]!.status = 'rejected'; });
  const s = structuredClone(state);
  delete s.agreements[id];
  const done = executeTrade(s, a);
  if (done.ok) {
    const net = a.offered.money - a.requested.money;
    logMove(done.value, net < 0 ? responderId : a.proposerId, net < 0 ? a.proposerId : responderId, Math.abs(net) || null, 'Trato aceptado');
  }
  if (done.ok) publish(done.value, responderId, 'trade', `🤝 ${done.value.players[responderId]!.name} aceptó el trato de ${done.value.players[a.proposerId]!.name}`);
  return done;
}
