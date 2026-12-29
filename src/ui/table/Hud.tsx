import { allIn } from '../../engine/core';
import { useEffect, useRef, useState } from 'react';
import { RULES, type GameState } from '../../types/game';
import { Token } from '../tokens';
import { Guide } from './Guide';

const EVENT = { boom: 'Auge Económico', crisis: 'Crisis Financiera', techInnovation: 'Innovación Tecnológica' };
const PALETTE = ['#e5484d', '#3b82f6', '#22a06b', '#d97706', '#A370F7', '#00FFFF'];

function Delta({ value }: { value: number }) {
  const last = useRef(value);
  const [d, setD] = useState(0);
  useEffect(() => { if (value !== last.current) { setD(value - last.current); last.current = value; } }, [value]);
  return d ? <b key={value} className={`delta ${d > 0 ? 'up' : 'down'}`}>{d > 0 ? '+' : '−'}${Math.abs(d)} 💵</b> : null;
}

/** Informativo: al llegar a 0 no pasa nada. */
function Timer({ playerId, rolling }: { playerId: string; rolling: boolean }) {
  const [left, setLeft] = useState(60);
  useEffect(() => { if (rolling) setLeft(60); }, [playerId, rolling]);
  useEffect(() => { const t = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000); return () => clearInterval(t); }, []);
  return <div className="timer">⏳ {left} s</div>;
}

export function Hud({ g, playerId, color, own, ownColor, muted, onMute, onCenter, onColor, onNew }: {
  g: GameState; playerId: string; color: string; own: string; ownColor: string; muted: boolean;
  onMute: () => void; onCenter: () => void; onColor: (c: string) => void; onNew: () => void;
}) {
  const [menu, setMenu] = useState(false);
  const [sure, setSure] = useState(false);
  const p = g.players[playerId]!;
  const mine = g.players[own]!;
  return (
    <>
      <div className="hud-tl">
        <div className="card" style={{ borderColor: ownColor }}>
          <Token id={mine.tokenId} color={ownColor} size={34} />
          <div><b>{mine.name}</b><span className="money">${mine.digitalBalance.toLocaleString('es')}</span><Delta key={own} value={mine.digitalBalance} /></div>
        </div>
        {mine.truce && <span className="badge">🛡 Tregua por racha: -50%</span>}
        {allIn(g, own) && <span className="badge">🔥 Todo o Nada activo</span>}
        <span className="turn" style={{ borderColor: color }}>Turno de {p.name}</span>
        <Timer playerId={playerId} rolling={g.phase === 'roll'} />
      </div>
      <div className="hud-tr">
        <button aria-label="Sonido" onClick={onMute}>{muted ? '🔇' : '🔊'}</button>
        <button onClick={onCenter}>Mi ficha</button>
        <Guide />
        <button aria-label="Menú" onClick={() => { setMenu(!menu); setSure(false); }}>☰</button>
        {menu && <div className="menu">
          <span>Color de pieza</span>
          <div>{PALETTE.map((c) => <button key={c} aria-label={c} className="swatch" style={{ background: c }} onClick={() => onColor(c)} />)}</div>
          <button onClick={() => (sure ? onNew() : setSure(true))}>{sure ? 'Sí, salir de esta partida' : 'Nueva partida'}</button>
        </div>}
      </div>
      <div className="hud-br">
        <b>Ronda {g.round}{g.round <= RULES.MAX_ROUNDS && ` / ${RULES.MAX_ROUNDS}`}</b><span>Turno de {p.name}</span>
        <span>Faltan por pasar Salida: {g.turnOrder.filter((x) => !g.players[x]!.isBankrupt && g.players[x]!.lapsCompleted < g.round)
          .map((x) => g.players[x]!.name).reduce((t, n, k, all) => (k === 0 ? n : k < 2 ? `${t}, ${n}` : k === 2 ? `${t} y ${all.length - 2} más` : t), '')}</span>
        {g.market.activeEvent && <span className="event">{EVENT[g.market.activeEvent.type]}</span>}
      </div>
    </>
  );
}
