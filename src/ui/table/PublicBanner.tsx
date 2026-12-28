import { useEffect, useRef, useState } from 'react';
import type { GameState } from '../../types/game';
import { activityLabel } from '../../engine/public';

/** Avisos del turno para todos. Espera a que la ficha termine de moverse. */
export function PublicBanner({ g, moving, watching, color }: { g: GameState; moving: boolean; watching: boolean; color: (id: string) => string }) {
  const event = g.lastPublicEvent;
  const seen = useRef(event?.id);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (moving || !event || event.id === seen.current) return;
    seen.current = event.id;
    setShown(true);
  }, [event?.id, moving]);
  useEffect(() => {
    if (!shown || moving) return; // el tiempo de lectura empieza al llegar
    const t = setTimeout(() => setShown(false), event?.type === 'card' ? 4500 : 3000);
    return () => clearTimeout(t);
  }, [shown, moving, event?.id]);

  const current = g.players[g.turnOrder[g.currentTurnIndex]!]!;
  const thinking = watching ? activityLabel(g.currentActivity) : '';
  return (
    <aside className="public" aria-live="polite">
      {thinking && <p className="thinking">{current.name} {thinking}</p>}
      {shown && !moving && event && !['card', 'pay', 'trade', 'casino'].includes(event.type) && (
        <button className={`notice ${event.type}`} style={{ borderLeftColor: color(event.playerId) }} onClick={() => setShown(false)}>
          <small>{g.players[event.playerId]!.name}</small>
          <b>{event.title}</b>
          {event.detail && <span>{event.detail}</span>}
        </button>
      )}
    </aside>
  );
}
