import { PENTHOUSE } from './core';
import { divest, mortgage, sellBuilding, settleDebt } from './transactionEngine';
import { RULES, type DeckId, type GameState, type HeldCard, type MonopolyPlayer, type PlayerId, type TurnPhase } from '../types/game';
import { BOARD, PROPERTIES, PROPERTY_BY_ID } from '../data/board';
import { CARDS, CARD_BY_ID } from '../data/cards';
import { checkWinner } from './endGame';
import { logMove, addRecord, changeScore, charge, currentPlayerId, fail, isBlocked, ok, returnCard, update, type Result, type Rng } from './core';
import { applyRoll, rollDice, sendToJail, type DiceRoll } from './diceMovement';
import { calculateRent, payDividends, randomMarketEvent, tickRentDiscounts } from './rentAndDividends';
import { advanceMarket } from './market';
import { publish, showCard } from './public';
import { checkDefaults, noteSkip } from './transactionEngine';

export function createPlayer(id: PlayerId, name: string): MonopolyPlayer {
  return {
    id, name, digitalBalance: RULES.STARTING_BALANCE, position: 0, properties: [],
    creditScore: RULES.CREDIT.BASE, loans: [], investments: [], heldCards: [], history: [],
    lapsCompleted: 0, isBankrupt: false, inJail: false, jailTurns: 0, doublesStreak: 0,
  };
}

/** Sin rng el mazo queda en orden (útil para pruebas). */
function deck(id: DeckId, rng?: Rng): string[] {
  const ids = CARDS.filter((c) => c.deck === id).map((c) => c.id);
  if (rng) {
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    }
  }
  return ids;
}

/** El orden de turnos es el orden del arreglo. */
export function createGame(players: Array<{ id: PlayerId; name: string }>, rng?: Rng): GameState {
  if (players.length < 2 || players.length > RULES.MAX_PLAYERS || new Set(players.map((p) => p.id)).size !== players.length) {
    throw new Error('Se necesitan de 2 a 8 jugadores con id único');
  }
  const game: GameState = {
    players: Object.fromEntries(players.map((p) => [p.id, createPlayer(p.id, p.name)])),
    turnOrder: players.map((p) => p.id),
    currentTurnIndex: 0, round: 1, phase: 'roll',
    properties: Object.fromEntries(PROPERTIES.map((p) =>
      [p.id, { propertyId: p.id, ownerId: null, buildingLevel: 0, isMortgaged: false }])),
    market: { activeEvent: null, eventEndsAtRound: null },
    agreements: {}, rentDiscounts: [], pendingPayments: [], casinoUsedThisTurn: false,
    decks: { chance: deck('chance', rng), community: deck('community', rng) },
    rentDue: null, winnerIds: null, lastRoll: null,
    marketHistory: { TechCorp: [], BioHealth: [], InfraGlobal: [], NVDA: [] },
    lastPublicEvent: null, currentActivity: 'idle',
    vote: null, voteAfter: RULES.MAX_ROUNDS, activeCards: [], cardSeq: 0,
    marketOdds: { TechCorp: 0.5, BioHealth: 0.5, InfraGlobal: 0.5, NVDA: 0.5 },
  };
  // 16 movimientos previos a la partida, para que la gráfica no empiece vacía.
  if (rng) for (let i = 0; i < 16; i++) advanceMarket(game, rng);
  return game;
}

/** Efectos de cruzar Salida (el sueldo ya se abonó). */
function onPassGo(s: GameState, id: PlayerId, rng: Rng): GameState {
  return checkDefaults(tickRentDiscounts(payDividends(s, id, rng), id), id);
}

/** Mueve hacia delante (cobrando Salida) y resuelve la casilla. */
function moveTo(s: GameState, id: PlayerId, position: number, rng: Rng, now: string): GameState {
  const p = s.players[id]!;
  const passed = position < p.position;
  p.position = position;
  if (passed) {
    p.lapsCompleted += 1;
    p.digitalBalance += RULES.GO_SALARY;
    logMove(s, null, id, RULES.GO_SALARY, 'Sueldo de Salida');
    s = onPassGo(s, id, rng);
  }
  return land(s, id, rng, now);
}

function drawCard(s: GameState, id: PlayerId, deckId: DeckId, rng: Rng, now: string): GameState {
  const cardId = s.decks[deckId].shift();
  if (!cardId) return s;
  const card = CARD_BY_ID[cardId]!;
  addRecord(s, id, card.text, now, deckId);
  showCard(s, id, deckId, deckId === 'chance' ? 'Suerte' : 'Arca Comunal', card.text);
  publish(s, id, 'card', deckId === 'chance' ? 'Suerte' : 'Arca Comunal', card.text);
  if (card.effects[0]![0] !== 'keep') returnCard(s, cardId);
  for (const [kind, arg, extra] of card.effects) s = applyEffect(s, id, cardId, kind!, arg!, extra, rng, now);
  return s;
}

function applyEffect(s: GameState, id: PlayerId, cardId: string, kind: string, arg: string,
  extra: string | undefined, rng: Rng, now: string): GameState {
  const p = s.players[id]!;
  const n = Number(arg);
  const rivals = s.turnOrder.filter((x) => x !== id && !s.players[x]!.isBankrupt);
  const gain = (amount: number, shown: number | null = amount) => {
    if (amount < 0) return charge(s, id, null, -amount, 'Carta');
    p.digitalBalance += amount;
    if (amount) logMove(s, null, id, shown, 'Carta');
  };
  switch (kind) {
    case 'keep': p.heldCards.push({ cardId, type: arg as HeldCard['type'], transferable: true }); break;
    case 'money': gain(n); break;
    case 'wealthTax':
      for (const pid of s.turnOrder) {
        const q = s.players[pid]!;
        if (!q.isBankrupt && q.digitalBalance > n) charge(s, pid, null, n, 'Impuesto al Patrimonio');
      }
      break;
    case 'random': gain(n * (1 + Math.floor(rng() * 10))); break;
    case 'score': changeScore(p, n); break;
    case 'jail': sendToJail(p); break;
    case 'dividends': return payDividends(s, id, rng);
    case 'boom': case 'crisis': case 'tech':
      s.market = { activeEvent: randomMarketEvent(rng, kind), eventEndsAtRound: s.round + RULES.MARKET_EVENT_DURATION };
      break;
    case 'go': return moveTo(s, id, 0, rng, now);
    case 'to': return moveTo(s, id, n, rng, now);
    case 'casino': {
      const casinos = BOARD.filter((x) => x.type === 'casino').map((x) => x.position);
      return moveTo(s, id, casinos.find((x) => x > p.position) ?? casinos[0]!, rng, now);
    }
    case 'step':
      if (n > 0) return moveTo(s, id, (p.position + n) % RULES.BOARD_SIZE, rng, now);
      p.position = (p.position + n + RULES.BOARD_SIZE) % RULES.BOARD_SIZE; // retroceder no cobra Salida
      return land(s, id, rng, now);
    case 'perProperty': gain(-Math.min(400, n * p.properties.length)); break;
    case 'perBuilding': gain(-n * p.properties.reduce((t, x) => t + s.properties[x]!.buildingLevel, 0)); break;
    case 'sector': gain(100 * p.properties.filter((x) => PROPERTY_BY_ID[x]!.sector === arg).length); break;
    case 'collect': {
      for (const r of rivals) charge(s, r, id, n, 'Carta');
      for (const r of rivals) if (s.players[r]!.isBot) s = botPays(s, r);
      const owing = rivals.filter((r) => s.pendingPayments.some((d) => d.debtorId === r && d.creditorId === id));
      if (owing.length) publish(s, id, 'debt', `⏳ Sin saldo, quedan debiendo a ${s.players[id]!.name}: ${owing.map((r) => s.players[r]!.name).join(', ')}`);
      break;
    }
    case 'pay': for (const r of rivals) charge(s, id, r, n, 'Carta'); break;
    case 'shares': gain(p.investments.some((i) => i.companyId === arg) ? Number(extra) : 50, null); break;
    case 'capital': gain(Math.min(500, Math.max(100, Math.floor(p.digitalBalance / 10)))); break;
  }
  return s;
}

/** Un bot sin saldo vende o hipoteca en el momento para pagar lo que le cobra una carta. */
function botPays(state: GameState, botId: PlayerId): GameState {
  if (!state.pendingPayments.some((d) => d.debtorId === botId)) return state;
  const turnIndex = state.currentTurnIndex;
  let s: GameState = { ...state, currentTurnIndex: state.turnOrder.indexOf(botId) };
  const attempt = (result: ReturnType<typeof settleDebt>) => { if (result.ok) s = result.value; };
  const { investments, properties } = s.players[botId]!;
  const tries = [
    ...investments.map((i) => () => divest(s, i.companyId, i.amountInvested)),
    ...properties.flatMap((p) => Array.from({ length: PENTHOUSE }, () => () => sellBuilding(s, p))),
    ...properties.map((p) => () => mortgage(s, p)),
  ];
  attempt(settleDebt(s));
  for (const next of tries) {
    if (!s.pendingPayments.some((d) => d.debtorId === botId)) break;
    attempt(next());
    attempt(settleDebt(s));
  }
  return { ...s, currentTurnIndex: turnIndex };
}

function payRent(s: GameState, from: PlayerId, to: PlayerId, full: number): void {
  const p = s.players[from]!;
  const amount = p.truce ? Math.ceil(full / 2) : full;
  const at = BOARD[p.position]!.propertyId;
  if (p.truce) {
    p.truce = false;
    p.rentStreak = 0;
  } else {
    if (!p.paidRent) p.rentStreak = (p.rentStreak ?? 0) + 1;
    if ((p.rentStreak ?? 0) >= 2 || (at && s.properties[at]!.buildingLevel === PENTHOUSE)) {
      p.truce = p.truceFresh = true;
      publish(s, from, 'debt', `🛡 Tregua por racha: ${p.name} tiene -50% en su siguiente renta`);
    }
  }
  p.paidRent = true;
  const paid = s.players[from]!.digitalBalance >= amount;
  charge(s, from, to, amount, 'Renta');
  if (!p.truceFresh) publish(s, from, 'pay', `💸 ${s.players[from]!.name} ${paid ? 'pagó' : 'debe'} $${amount} de renta a ${s.players[to]!.name}`);
}

/** Resuelve la casilla en la que está el jugador. */
function land(s: GameState, id: PlayerId, rng: Rng, now: string): GameState {
  const player = s.players[id]!;
  const square = BOARD[player.position]!;
  if (square.type === 'goToJail') {
    sendToJail(player);
    addRecord(s, id, 'Enviado a la cárcel', now);
    showCard(s, id, 'jail', 'A la cárcel', 'Caíste en "Ir a la cárcel". Vas directo, sin cobrar la Salida.');
  } else if (square.type === 'tax') {
    charge(s, id, null, square.taxAmount ?? 0, 'Impuesto');
    showCard(s, id, 'tax', square.name, `Paga $${square.taxAmount} al banco.`);
  }
  else if (square.type === 'market') {
    for (const i of player.investments) i.amountInvested *= 2;
    showCard(s, id, 'market', 'Bolsa', player.investments.length ? 'Caíste en Bolsa: el valor de tus inversiones se duplica.' : 'Caíste en Bolsa, pero no tienes inversiones que duplicar.');
    s = payDividends(s, id, rng);
  }
  else if (square.type === 'chance' || square.type === 'community') s = drawCard(s, id, square.type, rng, now);
  else if (square.propertyId) {
    const owner = s.properties[square.propertyId]!.ownerId;
    const amount = calculateRent(s, square.propertyId, id);
    if (owner && amount > 0) {
      if (player.heldCards.some((c) => usable(c.type, amount))) s.rentDue = { creditorId: owner, amount };
      else payRent(s, id, owner, amount);
    }
  }
  return s;
}

/** Fase 1 (tirar) y efectos automáticos de la casilla. */
export function playRoll(state: GameState, rng: Rng, forced?: DiceRoll, now = ''): Result {
  if (state.winnerIds) return fail('GAME_OVER');
  if (state.vote) return fail('VOTING');
  if (state.phase !== 'roll') return fail('WRONG_PHASE');
  if (isBlocked(state)) return fail('PENDING_PAYMENT');
  const id = currentPlayerId(state);
  if (state.players[id]!.isBankrupt) return fail('PLAYER_BANKRUPT');
  const roll = forced ?? rollDice(rng);
  const move = applyRoll(state, id, roll);
  let s = move.state;
  s.phase = 'resolveSquare';
  s.activeCards = [];
  s.lastRoll = { die1: roll.die1, die2: roll.die2, total: roll.total, isDoubles: roll.isDouble,
    playerId: id, rollId: (state.lastRoll?.rollId ?? 0) + 1 };
  if (s.players[id]!.inJail && !state.players[id]!.inJail) {
    addRecord(s, id, 'Enviado a la cárcel', now);
    showCard(s, id, 'jail', 'A la cárcel', 'Tres dobles seguidos: vas directo a la cárcel.');
  }
  if (!move.moved) return ok(s);

  if (move.passedGo) s = onPassGo(s, id, rng);
  s = land(s, id, rng, now);
  syncRound(s, rng);
  return ok(s);
}

const usable = (type: HeldCard['type'], rent: number) =>
  type === 'rentExemption';

/** Paga el alquiler pendiente o lo anula con una carta. */
export function resolveRent(state: GameState, cardId?: string): Result {
  return update(state, (s) => {
    const due = s.rentDue;
    const id = currentPlayerId(s);
    if (!due) return 'NO_RENT_DUE';
    if (cardId) {
      const p = s.players[id]!;
      const i = p.heldCards.findIndex((c) => c.cardId === cardId && usable(c.type, due.amount));
      if (i < 0) return 'CARD_NOT_USABLE';
      p.heldCards.splice(i, 1);
      returnCard(s, cardId);
      s.players[due.creditorId]!.digitalBalance += due.amount;
      logMove(s, null, due.creditorId, due.amount, `Renta de ${p.name}, paga el banco`);
      publish(s, id, 'pay', `🏦 El banco pagó la renta de $${due.amount} a ${s.players[due.creditorId]!.name} por ${p.name}`);
    } else payRent(s, id, due.creditorId, due.amount);
    s.rentDue = null;
  });
}

const NEXT: Partial<Record<TurnPhase, TurnPhase>> = {
  resolveSquare: 'manageProperties',
  manageProperties: 'strategicActions',
};

export function nextPhase(state: GameState): Result {
  return update(state, (s) => {
    if (s.rentDue) return 'RENT_DUE';
    const next = NEXT[s.phase];
    if (!next) return 'WRONG_PHASE';
    s.phase = next;
  });
}

/**
 * La ronda es el mínimo de vueltas entre los jugadores activos, más 1:
 * avanza cuando el último que faltaba cruza la Salida.
 */
function syncRound(s: GameState, rng: Rng): void {
  const active = s.turnOrder.filter((id) => !s.players[id]!.isBankrupt);
  const target = Math.min(...active.map((id) => s.players[id]!.lapsCompleted)) + 1;
  while (s.round < target) {
    s.round += 1;
    if (s.market.eventEndsAtRound !== null && s.round >= s.market.eventEndsAtRound) {
      s.market = { activeEvent: null, eventEndsAtRound: null };
    }
    if (s.round % RULES.MARKET_EVENT_EVERY === 0) {
      const event = randomMarketEvent(rng);
      s.market = { activeEvent: event, eventEndsAtRound: s.round + RULES.MARKET_EVENT_DURATION };
      const [title, text] = event.type === 'boom' ? ['Auge Económico', 'Las subidas de la Bolsa pegan más fuerte.']
        : event.type === 'crisis' ? ['Crisis Financiera', 'Las bajadas pegan más fuerte y las subidas menos.']
        : ['Innovación Tecnológica', 'TechCorp recibe un impulso extra.'];
      showCard(s, currentPlayerId(s), 'market', title, `${text} Dura ${RULES.MARKET_EVENT_DURATION} rondas.`);
    }
  }
}

export function endTurn(state: GameState, rng: Rng): Result {
  return update(state, (s) => {
    const id = currentPlayerId(s);
    const p = s.players[id]!;
    if (s.phase === 'roll' && !p.isBankrupt) return 'MUST_ROLL';
    if (isBlocked(s)) return 'PENDING_PAYMENT';
    // Las propuestas sin respuesta caducan con el turno.
    for (const a of Object.values(s.agreements)) if (a.status === 'proposed') a.status = 'rejected';
    s.phase = 'roll';
    // Si cayó en una casilla libre y no la compró, se avisa a todos.
    if (s.lastRoll?.playerId === id) noteSkip(s);
    s.currentActivity = 'idle';
    s.activeCards = [];
    s.casinoUsedThisTurn = false;
    if (p.doublesStreak > 0 && !p.inJail && !p.isBankrupt) return; // repite turno
    if (!p.paidRent) p.rentStreak = 0;
    if (!p.truceFresh) p.truce = false; // vence si no la usó en este turno
    p.paidRent = p.truceFresh = false;
    p.doublesStreak = 0;
    const before = s.currentTurnIndex;
    for (let i = 0; i < s.turnOrder.length; i++) {
      s.currentTurnIndex = (s.currentTurnIndex + 1) % s.turnOrder.length;
      if (!s.players[currentPlayerId(s)]!.isBankrupt) break;
    }
    if (s.currentTurnIndex <= before) advanceMarket(s, rng); // vuelta completa de turnos
    syncRound(s, rng); // por si quebró el que faltaba
    checkWinner(s);
  });
}
