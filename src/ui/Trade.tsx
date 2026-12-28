import { useState } from 'react';
import { COMPANIES, type CompanyId, type GameState, type TradeBundle } from '../types/game';
import { PROPERTY_BY_ID } from '../data/board';
import { CARD_BY_ID } from '../data/cards';
import { currentPlayerId, type Result } from '../engine/core';
import { HeldMini, Mini, PropCard } from './table/Mini';
import * as tx from '../engine/transactionEngine';

const empty = (): TradeBundle => ({ money: 0, propertyIds: [], shares: [], cardIds: [] });
const toggle = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
const Num = ({ label, value, set }: { label: string; value: number; set: (n: number) => void }) => (
  <label className="row">{label}<input type="number" inputMode="numeric" value={value || ''} onChange={(e) => set(Math.max(0, Math.floor(+e.target.value)))} /></label>
);

function Side({ g, owner, b, set, hide }: { g: GameState; owner: string; b: TradeBundle; set: (b: TradeBundle) => void; hide?: boolean }) {
  const p = g.players[owner]!;
  return (
    <fieldset>
      <legend>Entrega {p.name}</legend>
      <Num label="Saldo" value={b.money} set={(money) => set({ ...b, money })} />
      <div className="cards">
        {p.properties.map((x) => <PropCard key={x} g={g} id={x} on={b.propertyIds.includes(x)} onClick={() => set({ ...b, propertyIds: toggle(b.propertyIds, x) })} />)}
        {!hide && p.heldCards.map(({ cardId: x }) => <HeldMini key={x} id={x} on={b.cardIds.includes(x)} onClick={() => set({ ...b, cardIds: toggle(b.cardIds, x) })} />)}
      </div>
      {(Object.keys(COMPANIES) as CompanyId[]).filter((c) => p.investments.some((i) => i.companyId === c)).map((c) => (
        <Num key={c} label={`Acciones ${c}`} value={b.shares.find((s) => s.companyId === c)?.amountInvested ?? 0}
          set={(n) => set({ ...b, shares: [...b.shares.filter((s) => s.companyId !== c), ...(n ? [{ companyId: c, amountInvested: n }] : [])] })} />
      ))}
    </fieldset>
  );
}

type Props = { g: GameState; run: (r: Result) => void; seats: string[]; online: boolean; viewOnly?: boolean };
export function Trade({ g, run, seats, online, viewOnly }: Props) {
  const me = currentPlayerId(g);
  const rivals = g.turnOrder.filter((x) => x !== me && !g.players[x]!.isBankrupt);
  const [other, setOther] = useState(rivals[0]!);
  const [offer, setOffer] = useState(empty);
  const [want, setWant] = useState(empty);
  const [quota, setQuota] = useState(0);
  const [laps, setLaps] = useState(3);
  const [rate, setRate] = useState(0);
  const [discountLaps, setDiscountLaps] = useState(3);
  const pending = Object.values(g.agreements).filter((a) => a.status === 'proposed' && seats.includes(a.counterpartyId) && !g.players[a.counterpartyId]!.isBot);
  const plans = Object.values(g.agreements).filter((a) => a.status === 'accepted' && a.installments?.debtorId === me);
  const mine = g.players[me]!;

  const propose = () => run(tx.proposeTrade(g, {
    id: `t-${Date.now()}`, proposerId: me, counterpartyId: other, offered: offer, requested: want,
    status: 'proposed', createdAtRound: g.round,
    // Cuotas: las paga el otro jugador, sin interés y con penalización de 50 puntos.
    ...(quota ? { installments: { debtorId: other, totalAmount: quota, remainingBalance: quota, installmentAmount: Math.ceil(quota / laps),
      interestRate: 0, dueLap: g.players[other]!.lapsCompleted + laps, collateralPropertyIds: want.propertyIds.length ? [] : offer.propertyIds, defaultPenalty: 50 } } : {}),
    // Descuento: tú se lo concedes en todas tus propiedades.
    rentDiscounts: rate ? [{ grantorId: me, beneficiaryId: other, propertyIds: mine.properties.filter((x) => !offer.propertyIds.includes(x)), rate: rate / 100, lapsRemaining: discountLaps }] : [],
  }));

  return (
    <div>
      {pending.map((a) => (
        <div className="msg" key={a.id}>
          <b>{g.players[a.counterpartyId]!.name}</b>, {g.players[a.proposerId]!.name} propone:
          {[a.offered, a.requested].map((b, i) => (
            <div key={i}>
              <p>{i ? '⬅ Tú entregas' : '➡ Recibes'}</p>
              <div className="cards">
                {b.money > 0 && <Mini color="#22c55e" icon="💵" title={`$${b.money}`} />}
                {b.propertyIds.map((x) => <PropCard key={x} g={g} id={x} />)}
                {b.cardIds.map((x) => <HeldMini key={x} id={x} />)}
                {b.shares.map((s) => <Mini key={s.companyId} color="#A370F7" icon="📈" title={s.companyId}><small>${s.amountInvested}</small></Mini>)}
              </div>
            </div>
          ))}
          {a.installments && <p>Además pagarías ${a.installments.totalAmount} en cuotas hasta tu vuelta {a.installments.dueLap}.</p>}
          {a.rentDiscounts.map((d, i) => <p key={i}>Descuento de renta {d.rate * 100}% por {d.lapsRemaining} vueltas.</p>)}
          <button className="main" onClick={() => run(tx.respondTrade(g, a.id, a.counterpartyId, true))}>Aceptar</button>
          <button onClick={() => run(tx.respondTrade(g, a.id, a.counterpartyId, false))}>Rechazar</button>
        </div>
      ))}
      {!viewOnly && <>
      {plans.map((a) => (
        <button key={a.id} onClick={() => run(tx.payInstallment(g, a.id, Math.min(a.installments!.installmentAmount, a.installments!.remainingBalance)))}>
          Pagar cuota (quedan ${a.installments!.remainingBalance})
        </button>
      ))}
      <select value={other} onChange={(e) => { setOther(e.target.value); setWant(empty()); }}>
        {rivals.map((x) => <option key={x} value={x}>{g.players[x]!.name}</option>)}
      </select>
      <Side g={g} owner={me} b={offer} set={setOffer} />
      <Side g={g} owner={other} b={want} set={setWant} hide={online} />
      <details>
        <summary>Cuotas y descuento de renta</summary>
        <Num label="Monto en cuotas (paga el otro)" value={quota} set={setQuota} />
        <Num label="Plazo (1–5 vueltas)" value={laps} set={setLaps} />
        <Num label="Descuento que das (% máx. 50)" value={rate} set={setRate} />
        <Num label="Vueltas (1–6)" value={discountLaps} set={setDiscountLaps} />
      </details>
      <button className="main" onClick={propose}>Proponer trato</button>
      </>}
    </div>
  );
}
