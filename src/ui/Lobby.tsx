import { useState } from 'react';
import * as rooms from '../online/rooms';

export function Lobby({ adapter, code, room, join, back }: { adapter: rooms.RoomAdapter; code: string; room: rooms.Room | null; join: (code: string) => void; back: () => void }) {
  const [name, setName] = useState('');
  const [typed, setTyped] = useState('');
  const [error, setError] = useState('');
  const who = name.trim() || 'Jugador';
  if (room) return (
    <main>
      <h1>Sala {code}</h1>
      {room.seats.map((s, i) => <p key={i}>{s.name}{s.bot && ` (${s.bot})`}</p>)}
      {room.hostUid === adapter.uid() ? <>
        {(['easy', 'normal', 'hard'] as const).map((d) => <button key={d} onClick={() => rooms.addBot(adapter, code, d)}>+ Bot {{ easy: 'fácil', normal: 'normal', hard: 'difícil' }[d]}</button>)}
        <button className="main" disabled={room.seats.length < 2} onClick={() => rooms.startGame(adapter, code, Math.random)}>Empezar</button>
      </> : <p>Esperando al anfitrión…</p>}
      <button onClick={() => join('')}>Salir de la sala</button>
    </main>
  );
  return (
    <main>
      <h1>Ruina &amp; Fortuna en línea</h1>
      <input placeholder="Tu alias" value={name} onChange={(e) => setName(e.target.value)} />
      <button className="main" onClick={async () => { try { const c = await rooms.createRoom(adapter, who, Math.random); c ? join(c) : setError('No se pudo crear la sala'); } catch (e) { console.error(e); setError('No se pudo crear la sala: revisa las reglas de Firebase'); } }}>Crear sala</button>
      <input placeholder="Código" value={typed} onChange={(e) => setTyped(e.target.value.toUpperCase())} />
      <button onClick={async () => { try { if (await rooms.joinRoom(adapter, typed, who)) return join(typed); } catch (e) { console.error(e); } setError('Sala inexistente, llena o ya empezada'); }}>Unirse</button>
      <p>{error}</p>
      <button onClick={back}>← Volver</button>
    </main>
  );
}
