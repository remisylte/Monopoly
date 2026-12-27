import type { ActiveCard } from '../../types/game';

const STYLE: Record<ActiveCard['kind'], [string, string, string]> = {
  chance: ['#f97316', 'Suerte', '?'], community: ['#0ea5e9', 'Arca Comunal', '✉'],
  market: ['#A370F7', 'Mercado', '📈'], tax: ['#ef4444', 'Impuesto', '💸'], jail: ['#FFC940', 'Cárcel', '⛓'],
};

/** Carta con el estilo del título de propiedad. Solo quien la activó la cierra, para todos. */
export function EventCard({ card, canClose, close }: { card: ActiveCard; canClose: boolean; close: () => void }) {
  const [color, label, icon] = STYLE[card.kind];
  return (
    <div className="overlay buy" role="dialog" aria-live="assertive">
      <div>
        <article className="title-card event-card" style={{ borderColor: color }}>
          <header style={{ background: color }}><small>{label}</small><b>{icon} {card.title}</b></header>
          <p className="event-text">{card.description}</p>
          <p>{card.playerName}</p>
        </article>
        {canClose ? <button className="main continue" onClick={close}>Continuar</button> : <p>Esperando a {card.playerName}…</p>}
      </div>
    </div>
  );
}
