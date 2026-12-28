import { useEffect, useRef, useState } from 'react';
import type { GameState, MoneyMove } from '../../types/game';
import { Token } from '../tokens';

/** Muestra los movimientos de dinero uno tras otro. */
export function MoneyFlow({ g, color, moving }: { g: GameState; color: (id: string) => string; moving: boolean }) {
  const seen = useRef(g.moveSeq ?? 0);
  const [queue, setQueue] = useState<MoneyMove[]>([]);
  useEffect(() => {
    const fresh = (g.moves ?? []).filter((m) => m.id > seen.current);
    seen.current = g.moveSeq ?? 0;
    if (fresh.length) setQueue((q) => [...q, ...fresh]);
  }, [g.moveSeq]);
  const move = moving ? undefined : queue[0];
  const ms = queue.length > 3 ? 1500 : 1800;
  useEffect(() => {
    if (!move) return;
    const t = setTimeout(() => setQueue((q) => q.slice(1)), ms);
    return () => clearTimeout(t);
  }, [move?.id]);
  if (!move) return null;
  const side = (id: string | null) => (
    <div className="who" style={{ borderColor: id ? color(id) : '#d4a838' }}>
      {id ? <Token id={g.players[id]!.tokenId} color={color(id)} size={34} /> : <span>🏦</span>}
      <b>{id ? g.players[id]!.name : 'Banco'}</b>
    </div>
  );
  return (
    <div className="flow" key={move.id} role="status" style={{ '--t': `${ms}ms` } as object}>
      {side(move.from)}
      <div className="path">
        <strong>{move.amount === null ? '💰' : `$${move.amount.toLocaleString('es')}`}</strong>
        <div className="bills">{[0, 1, 2].map((i) => <i key={i} style={{ animationDelay: `${i * 0.18}s` }}>💵</i>)}</div>
        <small>{move.label} ▶</small>
      </div>
      {side(move.to)}
    </div>
  );
}
