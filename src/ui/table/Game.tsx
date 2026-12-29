import { allIn } from '../../engine/core';
import { useEffect, useState, type ReactNode } from 'react';
import { type CompanyId, type GameState, } from '../../types/game';
import { BOARD, PROPERTY_BY_ID } from '../../data/board';
import { CARD_BY_ID } from '../../data/cards';
import { currentPlayerId, type Result } from '../../engine/core';
import * as turn from '../../engine/turnManager';
import * as tx from '../../engine/transactionEngine';
import { leaveJailEarly, rollDice } from '../../engine/diceMovement';
import { MarketChart } from './MarketChart';
import { EventCard } from './EventCard';
import { PublicBanner } from './PublicBanner';
import { dismissCard, setActivity } from '../../engine/public';
import { Trade } from '../Trade';
import { Board } from './Board';
import { PropCard } from './Mini';
import { MoneyFlow } from './MoneyFlow';
import { Hud } from './Hud';
import { Dock, type Action } from './Dock';
import { BuyModal, Properties } from './Cards';

const COLORS = ['#e5484d', '#3b82f6', '#22a06b', '#d97706', '#A370F7', '#00FFFF'];
const money = (n: number) => `$${n.toLocaleString('es')}`;
const stored = (key: string, fallback: any) => { try { return JSON.parse(localStorage.getItem(key)!) ?? fallback; } catch { return fallback; } };
const keep = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* sin guardado */ } };

/** Golpes cortos: dados rodando. */
function rattle() {
  try {
    const audio = new AudioContext();
    [0, 0.09, 0.2, 0.34, 0.46, 0.62, 0.8, 1.05].forEach((t, i) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'square';
      osc.frequency.value = 110 + ((i * 73) % 190);
      gain.gain.setValueAtTime(0.09 - i * 0.008, audio.currentTime + t);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + t + 0.05);
      osc.connect(gain).connect(audio.destination);
      osc.start(audio.currentTime + t); osc.stop(audio.currentTime + t + 0.06);
    });
    setTimeout(() => audio.close(), 1500);
  } catch { /* sin audio */ }
}

export function Game({ g, run, leave, mySeats, online, msg, setMsg }: {
  g: GameState; run: (r: Result) => void; leave: () => void; mySeats: string[]; online: boolean;
  msg: string; setMsg: (m: string) => void;
}) {
  const [panel, setPanel] = useState('');
  const [amount, setAmount] = useState(500);
  const [company, setCompany] = useState<CompanyId>('TechCorp');
  const [focus, setFocus] = useState(0);
  const [moving, setMoving] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => stored('monopoly-muted', false));
  const [colors, setColors] = useState<Record<string, string>>(() => stored('monopoly-colors', {}));
  const id = currentPlayerId(g);
  const p = g.players[id]!;
  const myTurn = mySeats.includes(id) && !p.isBot;
  const viewer = myTurn || !online ? id : mySeats[0]!;
  const me = g.players[viewer]!;
  const human = (x: string) => !g.players[x]!.isBot;
  const own = online ? mySeats.find(human) ?? mySeats[0]! : human(id) ? id : g.turnOrder.find(human) ?? id;
  const color = (x: string) => colors[x] ?? COLORS[g.turnOrder.indexOf(x)]!;
  const here = BOARD[p.position]!;
  const debt = g.pendingPayments.find((d) => d.debtorId === id);
  const canBuy = g.phase === 'resolveSquare' && !!here.propertyId && !g.properties[here.propertyId]!.ownerId;

  useEffect(() => { if (!muted) rattle(); }, [g.lastRoll?.rollId]);
  useEffect(() => { setPanel(''); }, [id]);
  // Se comparte qué tipo de ventana está abierta, nunca su contenido.
  useEffect(() => {
    if (!myTurn) return;
    const activity = ({ 'Gestión': 'properties', 'Títulos': 'properties', 'Bolsa': 'bolsa', 'Casino': 'casino', 'Tratos': 'trades' } as const)[panel as 'Bolsa'] ?? 'idle';
    const r = setActivity(g, activity);
    if (r.ok) run(r);
  }, [panel]);

  const Btn = (label: string, fn: () => Result) => <button key={label} onClick={() => run(fn())}>{label}</button>;
  const open = (name: string) => () => { setPanel(panel === name ? '' : name); setMsg(''); };
  const action = (icon: string, label: string, onClick: () => void, extra: Partial<Action> = {}) => ({ icon, label, onClick, ...extra });

  const [rejected, setRejected] = useState('');
  const [later, setLater] = useState('');
  const offer = `${g.round}-${id}-${p.position}`;
  const forSale = myTurn && canBuy && rejected !== offer;
  const actions: Action[] = [];
  if (myTurn) {
    if (g.rentDue) {
      actions.push(action('💸', `Pagar ${money(g.players[id]!.truce ? Math.ceil(g.rentDue.amount / 2) : g.rentDue.amount)}`, () => run(turn.resolveRent(g)), { big: true }));
      for (const c of p.heldCards.filter((c) => c.type === 'rentExemption'))
        actions.push(action('🃏', 'El banco paga la renta', () => run(turn.resolveRent(g, c.cardId))));
    }
    if (debt) actions.push(action('💸', `Deuda ${money(debt.amount)}`, () => run(tx.settleDebt(g)), { big: true }),
      action('🏳', 'Bancarrota', () => run(tx.declareBankruptcy(g))));
    if (p.heldCards.some((c) => c.type === 'debtForgiveness') && (debt ? !debt.creditorId : p.loans.some((l) => l.remainingBalance > 0)))
      actions.push(action('🕊', 'Perdonar hasta $3,000', () => run(tx.forgiveDebt(g))));
    if (tx.canRescue(g)) actions.push(action('🛟', 'Rescate $5000', () => run(tx.rescue(g)), { big: true }));
    if (!p.isBankrupt) actions.push(action('🎰', 'Casino', open('Casino'), { small: true }));
    if (p.isBankrupt) actions.push(action('⏭', 'Terminar Turno', () => run(turn.endTurn(g, Math.random)), { big: true }));
    else if (g.phase === 'roll') {
      actions.push(action('🎲', 'Lanzar', () => {
        const roll = rollDice(Math.random);
        setPanel('');
        run(turn.playRoll(g, Math.random, roll, new Date().toISOString()));
      }, { big: true }));
      if (p.inJail) actions.push(action('🔓', 'Pagar $500', () => run(leaveJailEarly(g, 'fine'))),
        action('🃏', 'Usar carta', () => run(leaveJailEarly(g, 'card'))));
      actions.push(action('📇', 'Ver Títulos', open('Títulos')));
    } else {
      if (forSale) actions.push(action('🏷', `Comprar ${money(PROPERTY_BY_ID[here.propertyId!]!.price)}`, () => run(tx.buyProperty(g)), { big: true }));
      actions.push(action('🏗', 'Gestión', open('Gestión')), action('📇', 'Títulos', open('Títulos')), action('🤝', 'Tratos', open('Tratos')),
        action('⏭', 'Terminar Turno', () => run(turn.endTurn(g, Math.random)), { big: !forSale }),
        action('📈', 'Bolsa', open('Bolsa'), { small: true }));
    }
  } else actions.push(action('📇', 'Ver Títulos', open('Títulos')));

  const input = <input type="number" inputMode="numeric" value={amount} onChange={(e) => setAmount(Math.floor(+e.target.value))} />;
  const panels: Record<string, ReactNode> = {
    'Gestión': me.properties.length ? me.properties.map((x) => <div className="row manage" key={x}>
      <PropCard g={g} id={x} />
      {Btn('Construir', () => tx.build(g, x))}{Btn('Vender', () => tx.sellBuilding(g, x))}
      {g.properties[x]!.isMortgaged ? Btn('Liberar', () => tx.unmortgage(g, x)) : Btn('Hipotecar', () => tx.mortgage(g, x))}
    </div>) : <p>Aún no tienes propiedades.</p>,
    'Bolsa': <>
      <MarketChart g={g} company={company} select={setCompany} />
      <div className="row">
        {(() => {
          const inv = me.investments.find((i) => i.companyId === company);
          if (!inv) return <span>Sin inversión (máximo $2,000)</span>;
          const gain = inv.amountInvested - (inv.paid ?? inv.amountInvested);
          return <span>Vale {money(inv.amountInvested)} <b className={gain >= 0 ? 'up' : 'down'}>{gain >= 0 ? `ganas ${money(gain)}` : `pierdes ${money(-gain)}`}</b>
            {inv.sellAtRound !== undefined && <small> · se vende sola en {Math.max(0, inv.sellAtRound - g.round)} rondas </small>}
            {myTurn && Btn('Retirar todo', () => tx.divest(g, company, inv.amountInvested))}</span>;
        })()}
        {input}{Btn('Invertir', () => tx.invest(g, company, amount))}{Btn('Retirar', () => tx.divest(g, company, amount))}
      </div>
    </>,
    'Casino': <><p>{allIn(g, id) && <b className="badge">🔥 Todo o Nada activo: si ganas cobras x3. </b>}Apuesta de $100 a $2.500, una vez por turno. Probabilidad actual: {tx.casinoTier(amount) ? `${Math.round(tx.winChance(g, tx.casinoTier(amount)!.probability) * 100)}%` : '—'}</p>
      <div className="row">{input}<button onClick={() => {
        const r = tx.placeBet(g, amount, Math.random);
        run(r);
        if (r.ok) setMsg(r.value.players[id]!.digitalBalance > p.digitalBalance ? '¡Ganaste!' : 'Perdiste la apuesta');
      }}>Apostar</button></div></>,
    'Tratos': <Trade key={id} g={g} run={run} seats={mySeats} online={online} />,
  };
  const proposal = online && Object.values(g.agreements).some((a) => a.status === 'proposed' && mySeats.includes(a.counterpartyId));
  // Aviso privado: solo en el turno del dueño.
  const sale = myTurn && p.lastSale?.round === g.round ? p.lastSale : null;
  const sold = sale ? `Se vendió tu ${sale.companyId}: recibes ${money(sale.amount)} (${sale.gain >= 0 ? 'ganaste' : 'perdiste'} ${money(Math.abs(sale.gain))})` : '';
  const news = sold || (p.history.at(-1)?.round === g.round ? p.history.at(-1)!.description : '');

  return (
    <div className="game">
      <Board g={g} playerId={id} colorOf={color} focus={focus} onMoving={setMoving} />
      <Hud g={g} playerId={id} color={color(id)} own={own} ownColor={color(own)} muted={muted}
        onMute={() => { keep('monopoly-muted', !muted); setMuted(!muted); }} onCenter={() => setFocus(focus + 1)}
        onColor={(c) => { const next = { ...colors, [own]: c }; keep('monopoly-colors', next); setColors(next); }} onNew={leave} />
      {(msg || news) && <p role="status" className="toast" onClick={() => setMsg('')}>{msg || news}</p>}
      {panel === 'Títulos' && <Properties g={g} viewer={viewer} colorOf={color} close={() => setPanel('')}
        privateSeats={online ? mySeats.filter((x) => !g.players[x]!.isBot) : g.turnOrder}
        finance={<>
          <p>Score {me.creditScore} · límite {money(tx.creditLimit(me.creditScore))} · interés {Math.round(tx.interestRate(me.creditScore) * 100)}%</p>
          {mySeats.includes(viewer) && <div className="row">{input}{myTurn && Btn('Pedir préstamo', () => tx.takeLoan(g, amount))}</div>}
          {mySeats.includes(viewer) && me.loans.filter((l) => l.remainingBalance > 0).map((l) => <div className="row" key={l.loanId}>
            Debes {money(l.remainingBalance)} (vuelta {l.dueLap}){Btn('Abonar', () => tx.repayLoan(g, l.loanId, Math.min(amount, l.remainingBalance), viewer))}</div>)}
        </>} />}
      {forSale && later !== offer && !g.rentDue && !panel && !moving && !g.activeCards?.length && <BuyModal id={here.propertyId!}
        buy={() => run(tx.buyProperty(g))} reject={() => { setRejected(offer); run(tx.declineProperty(g)); }} close={() => setLater(offer)} />}
      {((panel && panel !== 'Títulos') || proposal) && <section className="sheet">
        <div className="row"><b>{panel || 'Trato recibido'}</b>{panel && <button onClick={() => setPanel('')}>✕</button>}</div>
        {panel ? panels[panel] : <Trade g={g} run={run} seats={mySeats} viewOnly online />}
      </section>}
      <PublicBanner g={g} moving={moving} watching={!myTurn} color={color} />
      {g.activeCards?.[0] && !moving && <EventCard key={g.activeCards[0].id} card={g.activeCards[0]}
        canClose={mySeats.includes(g.activeCards[0].playerId) && !g.players[g.activeCards[0].playerId]!.isBot}
        close={() => run(dismissCard(g))} />}
      <MoneyFlow g={g} color={color} moving={moving} />
      <Dock actions={actions} />
    </div>
  );
}
