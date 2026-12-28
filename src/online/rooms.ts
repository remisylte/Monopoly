// Salas: lógica independiente de Firebase (se conecta con un RoomAdapter).
import type { BotDifficulty, GameState } from '../types/game';
import { currentPlayerId, type Rng } from '../engine/core';
import { castVote, resolveVote } from '../engine/endGame';
import { createGame } from '../engine/turnManager';

export interface Seat { uid?: string; name: string; token: string; bot?: BotDifficulty; away?: boolean }
export interface Room { hostUid: string; members: Record<string, true>; seats: Seat[]; state?: string; version: number; online?: Record<string, true> }

export interface RoomAdapter {
  uid(): string;
  /** Atómico. fn devuelve undefined para cancelar. Resuelve true si se guardó. */
  transact(code: string, fn: (room: Room | null) => Room | undefined): Promise<boolean>;
  /** Marca este dispositivo como conectado; se borra solo al perder la conexión. */
  presence?(code: string): () => void;
  subscribe(code: string, cb: (room: Room | null) => void): () => void;
}

const TOKEN_IDS = ['barco', 'jet', 'tren', 'auto', 'tarjeta', 'grafico'];
const freeToken = (seats: Seat[]) => TOKEN_IDS.find((t) => !seats.some((s) => s.token === t))!;
/** El estado viaja como texto: Realtime Database borra arreglos vacíos y nulls. */
export const readState = (room: Room | null): GameState | null => (room?.state ? JSON.parse(room.state) : null);

export async function createRoom(db: RoomAdapter, name: string, rng: Rng): Promise<string | null> {
  const code = Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(rng() * 31)]).join('');
  const uid = db.uid();
  const done = await db.transact(code, (room) =>
    room ? undefined : { hostUid: uid, members: { [uid]: true }, seats: [{ uid, name, token: TOKEN_IDS[0]! }], version: 0 });
  return done ? code : null;
}

export function joinRoom(db: RoomAdapter, code: string, name: string): Promise<boolean> {
  const uid = db.uid();
  return db.transact(code, (room) => {
    if (!room) return undefined;
    if (room.members[uid]) return room; // reconexión
    if (room.state || room.seats.length >= 6) return undefined;
    return { ...room, members: { ...room.members, [uid]: true }, seats: [...room.seats, { uid, name, token: freeToken(room.seats) }] };
  });
}

export function addBot(db: RoomAdapter, code: string, bot: BotDifficulty): Promise<boolean> {
  return db.transact(code, (room) => {
    if (!room || room.state || room.hostUid !== db.uid() || room.seats.length >= 6) return undefined;
    return { ...room, seats: [...room.seats, { name: `Bot ${room.seats.length}`, token: freeToken(room.seats), bot }] };
  });
}

export function startGame(db: RoomAdapter, code: string, rng: Rng): Promise<boolean> {
  return db.transact(code, (room) => {
    if (!room || room.state || room.hostUid !== db.uid() || room.seats.length < 2) return undefined;
    const g = createGame(room.seats.map((s, i) => ({ id: `p${i}`, name: s.name })), rng);
    room.seats.forEach((s, i) => Object.assign(g.players[`p${i}`]!, { tokenId: s.token }, s.bot ? { isBot: true, botDifficulty: s.bot } : {}));
    return { ...room, state: JSON.stringify(g), version: room.version + 1 };
  });
}

/** Jugadores que este dispositivo puede manejar: el suyo y, si es anfitrión, los bots. */
export const controlled = (room: Room, uid: string): string[] =>
  room.seats.flatMap((s, i) => ((s.uid === uid && !s.away) || ((s.bot || s.away) && room.hostUid === uid) ? [`p${i}`] : []));

const owed = (g: GameState, id: string) => g.players[id]!.loans.reduce((t, l) => t + l.remainingBalance, 0);

/** Sube un estado nuevo solo si nadie movió antes y a este dispositivo le corresponde. */
export function submit(db: RoomAdapter, code: string, baseVersion: number, next: GameState): Promise<boolean> {
  return db.transact(code, (room) => {
    const old = readState(room);
    if (!room || !old || room.version !== baseVersion) return undefined;
    const mine = controlled(room, db.uid());
    const answers = Object.values(old.agreements).some((a) =>
      a.status === 'proposed' && mine.includes(a.counterpartyId) && next.agreements[a.id]?.status !== 'proposed');
    if (!mine.includes(currentPlayerId(old)) && !answers && !mine.some((id) => owed(next, id) < owed(old, id))) return undefined;
    return { ...room, state: JSON.stringify(next), version: room.version + 1 };
  });
}

/** Espera antes de dar a alguien por ausente. */
export const GRACE_MS = 20000;

/** Releva al anfitrión ausente, pone un bot al jugador caído y le devuelve el control al volver. */
export function reconcile(db: RoomAdapter, code: string): Promise<boolean> {
  return db.transact(code, (room) => {
    const online = room?.online;
    const g = readState(room);
    if (!room || !online) return undefined;
    const uid = db.uid();
    const heir = online[room.hostUid] ? room.hostUid : room.seats.find((s) => s.uid && online[s.uid])?.uid;
    if (heir !== uid) return undefined; // solo actúa el anfitrión (o quien lo releva)
    let changed = heir !== room.hostUid;
    const seats = room.seats.map((s, i) => {
      if (!s.uid || !g) return s;
      const away = !online[s.uid];
      if (away === !!s.away) return s;
      changed = true;
      Object.assign(g.players[`p${i}`]!, { isBot: away, botDifficulty: 'normal' });
      return { ...s, away };
    });
    if (!changed) return undefined;
    if (g) resolveVote(g); // un ausente deja de contar
    return { ...room, hostUid: heir, seats, ...(g ? { state: JSON.stringify(g) } : {}), version: room.version + 1 };
  });
}

/** Cada dispositivo vota por su jugador, sea o no su turno. */
export function vote(db: RoomAdapter, code: string, playerId: string, end: boolean): Promise<boolean> {
  return db.transact(code, (room) => {
    const g = readState(room);
    if (!room || !g || !controlled(room, db.uid()).includes(playerId)) return undefined;
    const r = castVote(g, playerId, end);
    return r.ok ? { ...room, state: JSON.stringify(r.value), version: room.version + 1 } : undefined;
  });
}
