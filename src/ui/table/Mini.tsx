import type { ReactNode } from 'react';
import type { GameState } from '../../types/game';
import { GROUP_COLOR, PROPERTY_BY_ID } from '../../data/board';
import { CARD_BY_ID } from '../../data/cards';
import { calculateRent } from '../../engine/rentAndDividends';

const LEVEL = ['Terreno', '1 casa', '2 casas', '3 casas', '4 casas', '1 hotel', '2 hoteles', '♛ Penthouse'];

type Box = { color: string; icon: string; title: string; on?: boolean; onClick?: () => void; children?: ReactNode };
export function Mini({ color, icon, title, on, onClick, children }: Box) {
  return (
    <button type="button" className={`pcard${on ? ' on' : ''}`} onClick={onClick} aria-pressed={on}>
      <span className="pband" style={{ background: color }}>{on ? '✓' : icon}</span>
      <b>{title}</b>
      {children}
    </button>
  );
}

export function PropCard({ g, id, on, onClick }: { g: GameState; id: string; on?: boolean; onClick?: () => void }) {
  const d = PROPERTY_BY_ID[id]!;
  const st = g.properties[id]!;
  const transport = d.groupId === 'TR';
  const [first, ...rest] = d.name.split(' ');
  return (
    <Mini color={GROUP_COLOR[d.groupId]!} icon={transport ? first! : '🏙'} title={transport ? rest.join(' ') : d.name} on={on} onClick={onClick}>
      <span className="price">${d.price}</span>
      <small>{st.isMortgaged ? '🔒 Hipotecada' : `Renta $${calculateRent(g, id, '')}`}</small>
      {!transport && <small>{LEVEL[st.buildingLevel]}</small>}
    </Mini>
  );
}

export function HeldMini({ id, on, onClick }: { id: string; on?: boolean; onClick?: () => void }) {
  const card = CARD_BY_ID[id]!;
  const [color, icon, what] = card.effects[0]![1] === 'jailFree' ? ['#FFC940', '🔓', 'Sales de la cárcel']
    : card.effects[0]![1] === 'rentExemption' ? ['#22c55e', '🛡', 'El banco paga una renta']
    : ['#0ea5e9', '🏦', 'Hasta -$3,000 al banco'];
  return (
    <Mini color={color!} icon={icon!} title={card.text.split(' (')[0]!} on={on} onClick={onClick}>
      <small>{what}</small>
    </Mini>
  );
}
