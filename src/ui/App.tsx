import { useEffect, useRef, useState } from 'react';
import { currentPlayerId, type Result } from '../engine/core';
import * as turn from '../engine/turnManager';
import { netWorth } from '../engine/endGame';
import { botStep } from '../engine/bot';
import * as rooms from '../online/rooms';
import { Lobby } from './Lobby';
import { Token, TOKENS } from './tokens';
import { walkMs } from './table/path';
import { Guide } from './table/Guide';
import { castVote } from '../engine/endGame';
import { VoteModal } from './table/VoteModal';
import { Game } from './table/Game';
import type { GameState } from '../types/game';

const COLORS = ['#e5484d', '#3b82f6', '#22a06b', '#d97706', '#8b5cf6', '#0891b2'];
const KEY = 'monopoly-save-v4';
const ERRORS: Record<string, string> = {
  INSUFFICIENT_FUNDS: 'Saldo insuficiente', INVESTMENT_CAP: 'Máximo $2,000 por empresa', PENDING_PAYMENT: 'Primero paga tu deuda', CREDIT_LIMIT: 'Supera tu límite de crédito',
  INCOMPLETE_GROUP: 'Necesitas el grupo completo sin hipotecas', SELL_BUILDINGS_FIRST: 'Vende primero los edificios',
  UNFAIR_TRADE: 'Trato rechazado por juego limpio', INVALID_AMOUNT: 'Monto no válido', WRONG_PHASE: 'No se puede en esta fase',
};
const rng = Math.random;
const money = (n: number) => `$${n.toLocaleString('es')}`;
const load = (): GameState | null => { try { return JSON.parse(localStorage.getItem(KEY)!); } catch { return null; } };

type OnlineProps = { goOnline?: () => void; status?: string };

function Setup({ start, goOnline, status }: { start: (g: GameState) => void } & OnlineProps) {
  const ids = Object.keys(TOKENS);
  const [list, set] = useState([{ name: 'Jugador 1', token: ids[0]!, bot: '' }, { name: 'Jugador 2', token: ids[1]!, bot: '' }]);
  const edit = (i: number, patch: object) => set(list.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  return (
    <main>
      <h1>Ruina &amp; Fortuna</h1>
      <Guide />
      {goOnline && <div className="row"><button className="main" onClick={goOnline}>🌐 Jugar en línea</button></div>}
      {status && <p>{status}</p>}
      {list.map((p, i) => (
        <div className="row" key={i}>
          <Token id={p.token} color={COLORS[i]!} size={32} />
          <input value={p.name} onChange={(e) => edit(i, { name: e.target.value })} />
          <select value={p.token} onChange={(e) => edit(i, { token: e.target.value })}>
            {ids.map((id) => <option key={id} value={id}>{TOKENS[id]![0]}: {TOKENS[id]![1]}</option>)}
          </select>
          <select value={p.bot} onChange={(e) => edit(i, { bot: e.target.value })}>
            <option value="">Humano</option><option value="easy">Bot fácil</option><option value="normal">Bot normal</option><option value="hard">Bot difícil</option>
          </select>
        </div>
      ))}
      <div className="row">
        <button disabled={list.length >= 6} onClick={() => set([...list, { name: `Jugador ${list.length + 1}`, token: ids[list.length]!, bot: '' }])}>+ Jugador</button>
        <button disabled={list.length <= 2} onClick={() => set(list.slice(0, -1))}>− Jugador</button>
        <button className="main" onClick={() => {
          const g = turn.createGame(list.map((p, i) => ({ id: `p${i}`, name: p.name || `Jugador ${i + 1}` })), rng);
          list.forEach((p, i) => Object.assign(g.players[`p${i}`]!, { tokenId: p.token }, p.bot ? { isBot: true, botDifficulty: p.bot } : {}));
          start(g);
        }}>Empezar</button>
      </div>
    </main>
  );
}

export function App({ online, goOnline, back, status }: { online?: rooms.RoomAdapter; back: () => void } & OnlineProps) {
  const [local, setG] = useState<GameState | null>(load);
  // El código se recuerda para volver a la sala tras cerrar o recargar.
  const [code, setCode] = useState(() => { try { return (online && localStorage.getItem('monopoly-room')) || ''; } catch { return ''; } });
  useEffect(() => { try { if (online) code ? localStorage.setItem('monopoly-room', code) : localStorage.removeItem('monopoly-room'); } catch { /* sin guardado */ } }, [code]);
  useEffect(() => (code ? online?.presence?.(code) : undefined), [online, code]);
  const [room, setRoom] = useState<rooms.Room | null>(null);
  useEffect(() => (online && code ? online.subscribe(code, (r) => setRoom(r?.seats ? r : null)) : undefined), [online, code]);
  const g = online ? rooms.readState(room) : local;
  const [msg, setMsg] = useState('');
  const save = (s: GameState | null) => {
    if (online) {
      if (s && room) rooms.submit(online, code, room.version, s).then((done) => done || setMsg('No se pudo enviar; inténtalo otra vez'));
      else { setCode(''); setRoom(null); }
      return;
    }
    setG(s);
    try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch { /* sin guardado */ }
  };
  // Los bots los mueve este dispositivo en local, o solo el anfitrión en línea.
  const runsBots = !online || room?.hostUid === online.uid();
  // Si alguien se cae, tras la espera juega un bot; al volver recupera su turno enseguida.
  const connected = Object.keys(room?.online ?? {}).sort().join();
  useEffect(() => {
    if (!online || !room) return;
    const returned = room.seats.some((s) => s.away && s.uid && room.online?.[s.uid]);
    const t = setTimeout(() => rooms.reconcile(online, code), returned ? 0 : rooms.GRACE_MS);
    return () => clearTimeout(t);
  }, [connected]);
  // Los bots esperan a que termine el recorrido de la última tirada.
  const busy = useRef({ roll: g?.lastRoll?.rollId, event: g?.lastPublicEvent?.id, until: 0 });
  useEffect(() => {
    const roll = g?.lastRoll;
    if (roll && roll.rollId !== busy.current.roll) busy.current = { ...busy.current, roll: roll.rollId, until: Date.now() + walkMs(roll.total) + 500 };
    // Pausa para leer cada aviso público.
    const event = g?.lastPublicEvent?.id;
    if (event !== busy.current.event) busy.current = { ...busy.current, event, until: Math.max(Date.now(), busy.current.until) + 1800 };
    if (!g || !runsBots) return;
    const next = botStep(g, rng);
    if (!next?.ok) return;
    const timer = setTimeout(() => save(next.value), Math.max(g.activeCards?.length ? 4500 : 1400, busy.current.until - Date.now()));
    return () => clearTimeout(timer);
  });
  if (!g) return online ? <Lobby adapter={online} code={code} room={room} join={(c) => { setCode(c); if (!c) setRoom(null); }} back={back} /> : <Setup start={save} goOnline={goOnline} status={status} />;

  const id = currentPlayerId(g);
  const p = g.players[id]!;
  const run = (r: Result) => { if (r.ok) { save(r.value); setMsg(''); } else setMsg(ERRORS[r.error] ?? 'Acción no disponible'); };
  const mySeats = online ? rooms.controlled(room!, online.uid()) : g.turnOrder;
  if (g.winnerIds) return (
    <main>
      <h1>Ganó {g.winnerIds.map((w) => g.players[w]!.name).join(' y ')}</h1>
      {g.turnOrder.map((x) => <p key={x}>{g.players[x]!.name}: {g.players[x]!.isBankrupt ? 'bancarrota' : money(netWorth(g, x))}</p>)}
      <button className="main" onClick={() => save(null)}>Nueva partida</button>
    </main>
  );

  return <>
    <Game g={g} run={run} leave={() => save(null)} mySeats={mySeats} online={!!online} msg={msg} setMsg={setMsg} />
    {g.vote && <VoteModal g={g} seats={mySeats} vote={(player, end) => {
      if (online) rooms.vote(online, code, player, end).then((done) => done || setMsg('No se pudo votar; inténtalo otra vez'));
      else run(castVote(g, player, end));
    }} />}
  </>;
}
