// Fase 1: contratos de datos. Solo tipos y constantes, todo serializable a JSON.
// Dinero en enteros; tasas como fracción (0.02 = 2%).

export const RULES = {
  MAX_PLAYERS: 8,
  BOARD_SIZE: 129, // posiciones 0..79, Salida = 0
  DIE_SIDES: 12,
  STARTING_BALANCE: 5000,
  CREDIT: { MIN: 300, MAX: 900, BASE: 500, BLOCK_BELOW: 400, ON_TIME: 50, DEFAULT: -100 },
  LOAN_LIMIT: { BASE: 5000, MAX: 10000 },
  GO_SALARY: 400, // se suma a los dividendos
  BASE_INTEREST_RATE: 0.1,
  MAX_DOUBLES: 3,
  JAIL_POSITION: 32,
  JAIL_FINE: 500,
  MAX_JAIL_ATTEMPTS: 3,
  TECH_INNOVATION_BONUS: 0.2,
  MARKET_EVENT_EVERY: 5,
  MARKET_EVENT_DURATION: 2,
  MAX_ROUNDS: 20, // al terminarla se vota
  REVOTE_EVERY: 5,
  DIVIDEND_RATE: 0.02,
  MAX_INVESTMENT: 2000, // por empresa
  INVESTMENT_ROUNDS: 7,
  DEBT_FORGIVENESS_CAP: 3000,
  LOAN_TERM_LAPS: 3,
  FAIR_TRADE_MIN_RATIO: 0.5,
  CASINO: {
    MIN_BET: 100,
    MAX_BET: 2500,
    TIERS: [
      { tier: 'low', min: 100, max: 899, multiplier: 1.5, probability: 0.55 },
      { tier: 'medium', min: 900, max: 1699, multiplier: 2.0, probability: 0.45 },
      { tier: 'high', min: 1700, max: 2500, multiplier: 3.0, probability: 0.3 },
    ],
  },
  RENT_DISCOUNT: { MAX_RATE: 0.5, MAX_LAPS: 6 },
  BUILDING_RESALE_RATE: 0.5,
  UNMORTGAGE_SURCHARGE: 0.1,
} as const;

export type PlayerId = string;
export type PropertyId = string;
export type LoanId = string;
export type AgreementId = string;
export type CardId = string;

export type DeckId = 'chance' | 'community';

export type BotDifficulty = 'easy' | 'normal' | 'hard';

export type CompanyId = 'TechCorp' | 'BioHealth' | 'InfraGlobal' | 'NVDA';

// ---------- Jugador ----------
export interface MonopolyPlayer {
  id: PlayerId;
  name: string;
  digitalBalance: number;
  /** 0 a 79. */
  position: number;
  /** El dueño real se lee de PropertyState.ownerId; esta lista debe coincidir. */
  properties: PropertyId[];
  /** 300 a 900, base 500. */
  creditScore: number;
  loans: PlayerLoan[];
  investments: Investment[];
  heldCards: HeldCard[];
  history: PlayerStateRecord[];
  lapsCompleted: number;
  isBankrupt: boolean;
  /** Última venta automática, para avisar a su dueño. */
  lastSale?: { round: number; companyId: CompanyId; amount: number; gain: number };
  inJail: boolean;
  jailTurns: number;
  doublesStreak: number;
  tokenId?: string;
  isBot?: boolean;
  rescued?: boolean;
  /** Tregua por racha: turnos seguidos pagando renta y escudo del 50% en la siguiente. */
  rentStreak?: number;
  truce?: boolean;
  truceFresh?: boolean;
  paidRent?: boolean;
  botDifficulty?: BotDifficulty;
}

export interface PlayerLoan {
  loanId: LoanId;
  principalAmount: number;
  remainingBalance: number;
  interestRate: number;
  /** Vencimiento en vueltas del deudor (antes: dueDate). */
  dueLap: number;
  status: 'active' | 'paid' | 'defaulted';
}

export interface PlayerStateRecord {
  round: number;
  timestamp: string; // ISO 8601, lo inyecta quien llama; '' si no se indica
  description: string;
  cardType?: string;
}

export interface HeldCard {
  cardId: CardId;
  type: 'jailFree' | 'debtForgiveness' | 'rentExemption';
  transferable: boolean;
}

// ---------- Propiedades ----------
export type Sector = 'commercial' | 'industrial' | 'residential' | 'transport';

export interface PropertyDefinition {
  id: PropertyId;
  name: string;
  boardPosition: number;
  sector: Sector;
  groupId: string;
  price: number;
  mortgageValue: number;
  buildingCost: number;
  /** Índice = nivel de construcción. */
  rentByLevel: number[];
}

export interface PropertyState {
  propertyId: PropertyId;
  ownerId: PlayerId | null; // null = banco
  buildingLevel: number;
  isMortgaged: boolean;
}

// ---------- Bolsa ----------
export interface Company {
  id: CompanyId;
  volatility: 'high' | 'medium' | 'low';
  minReturn: number;
  maxReturn: number;
}

export const COMPANIES: Readonly<Record<CompanyId, Company>> = {
  TechCorp: { id: 'TechCorp', volatility: 'high', minReturn: -0.3, maxReturn: 0.5 },
  BioHealth: { id: 'BioHealth', volatility: 'medium', minReturn: -0.15, maxReturn: 0.25 },
  InfraGlobal: { id: 'InfraGlobal', volatility: 'low', minReturn: -0.05, maxReturn: 0.12 },
  NVDA: { id: 'NVDA', volatility: 'high', minReturn: -0.3, maxReturn: 0.5 },
};

export interface Investment {
  companyId: CompanyId;
  /** Valor actual: cambia cada ronda. */
  amountInvested: number;
  /** Lo que se puso de dinero, para mostrar ganancia o pérdida. */
  paid?: number;
  /** Ronda en la que se vende sola. */
  sellAtRound?: number;
}

export type MarketEvent =
  | { type: 'boom'; modifier: number }            // +0.20 a +0.50
  | { type: 'crisis'; modifier: number }          // -0.40 a -0.20
  | { type: 'techInnovation'; techBonus: number }; // +0.2 extra a TechCorp

export interface MarketState {
  activeEvent: MarketEvent | null;
  eventEndsAtRound: number | null;
}

// ---------- Negociación ----------
export interface TradeBundle {
  money: number;
  propertyIds: PropertyId[];
  shares: Investment[];
  cardIds: CardId[];
}

export interface InstallmentPlan {
  totalAmount: number;
  installmentAmount: number;
  remainingBalance: number;
  interestRate: number;
  dueLap: number;
  collateralPropertyIds: PropertyId[];
  /** Puntos que pierde el deudor si incumple: 50 a 100. */
  defaultPenalty: number;
}

export interface RentDiscount {
  beneficiaryId: PlayerId;
  grantorId: PlayerId;
  propertyIds: PropertyId[];
  /** Mayor que 0 y hasta 0.5. */
  rate: number;
  /** 1 a 6. */
  lapsRemaining: number;
}

export interface TradeAgreement {
  id: AgreementId;
  proposerId: PlayerId;
  counterpartyId: PlayerId;
  offered: TradeBundle;   // entrega el proponente
  requested: TradeBundle; // entrega la contraparte
  installments?: InstallmentPlan & { debtorId: PlayerId };
  rentDiscounts: RentDiscount[];
  status: 'proposed' | 'accepted' | 'rejected' | 'completed' | 'defaulted';
  createdAtRound: number;
}

// ---------- Casino ----------
export type CasinoTier = 'low' | 'medium' | 'high';

export interface CasinoBet {
  playerId: PlayerId;
  amount: number;
  tier: CasinoTier;
}

// ---------- Partida ----------
export type TurnPhase = 'roll' | 'resolveSquare' | 'manageProperties' | 'strategicActions';

export interface GameState {
  players: Record<PlayerId, MonopolyPlayer>;
  turnOrder: PlayerId[];
  currentTurnIndex: number;
  round: number;
  phase: TurnPhase;
  properties: Record<PropertyId, PropertyState>;
  market: MarketState;
  agreements: Record<AgreementId, TradeAgreement>;
  rentDiscounts: RentDiscount[];
  /** Deudas sin saldo suficiente; bloquean el fin del turno. */
  pendingPayments: PendingPayment[];
  casinoUsedThisTurn: boolean;
  /** Última tirada de cualquier jugador; rollId crece en cada lanzamiento. */
  lastRoll: LastRoll | null;
  lastPublicEvent: PublicEvent | null;
  /** Últimos movimientos de dinero, para animarlos en todos los dispositivos. */
  moves?: MoneyMove[];
  moveSeq?: number;
  currentActivity: Activity;
  /** Cartas y eventos en pantalla para todos; se muestra la primera. */
  activeCards: ActiveCard[];
  cardSeq: number;
  /** Votación abierta para terminar; mientras exista, la partida está en pausa. */
  vote: Record<PlayerId, boolean> | null;
  /** Ronda tras la cual toca la próxima votación. */
  voteAfter: number;
  /** Probabilidad de que cada empresa suba en la próxima ronda (oculta). */
  marketOdds: Record<CompanyId, number>;
  /** Últimas 20 velas de cada empresa, de la más antigua a la más reciente. */
  marketHistory: Record<CompanyId, Candle[]>;
  /** Ids de cartas en orden; la primera es la siguiente. */
  decks: Record<DeckId, CardId[]>;
  /** Alquiler esperando que el jugador pague o use una carta. */
  rentDue: { creditorId: PlayerId; amount: number } | null;
  /** null mientras la partida sigue; varios ids si hay empate. */
  winnerIds: PlayerId[] | null;
}

/** null = banco; amount null = no se muestra la cifra. */
export interface MoneyMove { id: number; from: PlayerId | null; to: PlayerId | null; amount: number | null; label: string }

export interface LastRoll {
  die1: number; die2: number; total: number; isDoubles: boolean; playerId: PlayerId; rollId: number;
}

export interface Candle { open: number; high: number; low: number; close: number }

export type Activity = 'idle' | 'thinking' | 'properties' | 'bolsa' | 'casino' | 'trades';

export interface PublicEvent {
  id: number; playerId: PlayerId; type: 'buy' | 'skip' | 'card' | 'casino' | 'pay' | 'trade' | 'debt'; title: string; detail?: string;
}

export interface ActiveCard {
  id: number; playerId: PlayerId; playerName: string;
  kind: 'chance' | 'community' | 'market' | 'tax' | 'jail'; title: string; description: string;
}

export interface PendingPayment {
  debtorId: PlayerId;
  creditorId: PlayerId | null; // null = banco
  amount: number;
}
