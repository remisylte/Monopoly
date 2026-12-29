import { useState, type ReactNode } from 'react';
import type { GameState } from '../../types/game';
import { GROUP_COLOR, PROPERTIES, PROPERTY_BY_ID } from '../../data/board';
import { CARD_BY_ID } from '../../data/cards';
import { HeldMini, PropCard } from './Mini';

const TRANSPORT = Array.from({ length: 16 }, (_, i) => `Con ${i + 1} transporte(s)`);
const LEVELS = ['Terreno', '1 casa', '2 casas', '3 casas', '4 casas', '1 hotel', '2 hoteles', '♛ Penthouse'];
const COUNTRY: Record<string, string> = { CO: 'Colombia', MX: 'México', BR: 'Brasil', AR: 'Argentina', ES: 'España', IT: 'Italia',
  FR: 'Francia', DE: 'Alemania', UK: 'Reino Unido', CA: 'Canadá', AU: 'Australia', KR: 'Corea del Sur', CN: 'China', US: 'Estados Unidos', CH: 'Suiza', JP: 'Japón',
  EG: 'Egipto', VN: 'Vietnam', MA: 'Marruecos', TH: 'Tailandia', IN: 'India', CL: 'Chile', RU: 'Rusia', GR: 'Grecia', TU: 'Turquía', NO: 'Noruega', AE: 'Emiratos Árabes' };

export function TitleCard({ id, level }: { id: string; level?: number }) {
  const d = PROPERTY_BY_ID[id]!;
  return (
    <article className="title-card">
      <header style={{ background: GROUP_COLOR[d.groupId] }}><small>{COUNTRY[d.groupId] ?? 'Transporte'}</small><b>{d.name}</b></header>
      <dl>
        {d.rentByLevel.map((rent, i) => <div key={i} className={i === level ? 'on' : i === 7 && d.groupId !== 'TR' ? 'gold' : ''}><dt>{(d.groupId === 'TR' ? TRANSPORT : LEVELS)[i]}</dt><dd>${rent.toLocaleString('es')}</dd></div>)}
        <div className="sep"><dt>Edificio</dt><dd>${d.buildingCost}</dd></div>
        <div><dt>Penthouse (3×)</dt><dd>${d.buildingCost * 3}</dd></div>
        <div><dt>Hipoteca</dt><dd>${d.mortgageValue}</dd></div>
      </dl>
      <p>Grupo: {PROPERTIES.filter((x) => x.groupId === d.groupId).map((x) => x.name).join(' · ')}</p>
    </article>
  );
}

export function Properties({ g, viewer, privateSeats, colorOf, finance, close }: {
  g: GameState; viewer: string; privateSeats: string[]; colorOf: (id: string) => string; finance: ReactNode; close: () => void;
}) {
  const [who, setWho] = useState(viewer);
  const [picked, setPicked] = useState('');
  const [card, setCard] = useState('');
  const p = g.players[who]!;
  const owned = PROPERTIES.filter((x) => g.properties[x.id]!.ownerId === who);
  const shown = owned.some((x) => x.id === picked) ? picked : owned[0]?.id;
  const groups = [...new Set(owned.map((x) => x.groupId))];
  return (
    <div className="overlay">
      <button className="close" onClick={close}>✕</button>
      {card && <div className="overlay buy" onClick={() => setCard('')}><div>
        <article className="title-card"><header><b>Tu carta</b></header><p>{CARD_BY_ID[card]!.text}</p></article>
        <button className="main">Cerrar</button></div></div>}
      <div className="columns">
        <div className="preview">
          <h2>Vista previa</h2>
          {shown ? <TitleCard id={shown} level={g.properties[shown]!.buildingLevel} /> : <p>Sin propiedades.</p>}
        </div>
        <div>
          <h2>Propiedades de {p.name}</h2>
          <div className="cards">{groups.flatMap((group) => owned.filter((x) => x.groupId === group)).map((x) =>
            <PropCard key={x.id} g={g} id={x.id} onClick={() => setPicked(x.id)} />)}</div>
          <h2>Misceláneo</h2>
          {privateSeats.includes(who)
            ? <div className="cards">{p.heldCards.map((c) => <HeldMini key={c.cardId} id={c.cardId} onClick={() => setCard(c.cardId)} />)}</div>
            : <p>{p.heldCards.length} carta(s) privada(s)</p>}
          {who === viewer && finance}
        </div>
        <div>
          <h2>Seleccionar jugador</h2>
          {g.turnOrder.map((x) => <button key={x} className={`player${x === who ? ' on' : ''}`} style={{ borderColor: colorOf(x) }} onClick={() => setWho(x)}>
            {g.players[x]!.name}<small>${g.players[x]!.digitalBalance.toLocaleString('es')}</small>
          </button>)}
        </div>
      </div>
    </div>
  );
}

/** Tocar fuera la oculta sin rechazar: la compra queda en el dock. */
export function BuyModal({ id, buy, reject, close }: { id: string; buy: () => void; reject: () => void; close: () => void }) {
  return (
    <div className="overlay buy" onClick={close}>
      <div onClick={(e) => e.stopPropagation()}>
        <TitleCard id={id} />
        <p>¿Comprar propiedad? ${PROPERTY_BY_ID[id]!.price}</p>
        <button className="yes" aria-label="Comprar" onClick={buy}>✓</button>
        <button className="no" aria-label="Rechazar" onClick={reject}>✕</button>
      </div>
    </div>
  );
}
