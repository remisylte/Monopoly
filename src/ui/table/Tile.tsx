import type { PropertyState } from '../../types/game';
import { GROUP_COLOR, PROPERTY_BY_ID, type Square } from '../../data/board';
import { Piece3D } from './Piece3D';
import { Buildings, ICONS } from './art';

const LABEL: Record<string, string> = {
  go: 'Salida', jail: 'Cárcel', goToJail: 'A la cárcel', parking: 'Descanso', casino: 'Casino', market: 'Bolsa', chance: 'Suerte', community: 'Arca', tax: 'Impuesto',
};

export interface Piece { id: string; token?: string; color: string; hop?: boolean }

export function Tile({ square, state, owner, pieces, active, reach, size, style, onClick, onHover }: {
  square: Square; state?: PropertyState; owner?: string; pieces: Piece[]; active: boolean; reach: number; size: number;
  style: object; onClick: () => void; onHover?: (e: { clientX: number; clientY: number } | null) => void;
}) {
  const def = square.propertyId ? PROPERTY_BY_ID[square.propertyId] : undefined;
  return (
    <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') onClick(); }} id={`sq-${square.position}`} className={`sq ${square.type}${active ? ' active' : ''}${reach ? ' reach' : ''}${state?.isMortgaged ? ' mortgaged' : ''}`}
      style={{ ...style, ...(def ? { '--c': GROUP_COLOR[def.groupId] } : {}), ...(owner ? { boxShadow: `inset 0 -4px 0 ${owner}` } : {}) }}
      aria-label={square.name} onClick={onClick} onMouseMove={onHover} onMouseLeave={() => onHover?.(null)}>
      {def ? <>
        <span className="band"><Buildings level={state?.buildingLevel ?? 0} /></span>
        <span className="name">{def.name}</span>
        <span className="price">{state?.isMortgaged ? 'HIPOT.' : `$${def.price}`}</span>
      </> : <>
        {ICONS[square.type]}
        <span className="name">{square.type === 'tax' ? `-$${square.taxAmount}` : LABEL[square.type]}</span>
      </>}
      {!!reach && <em className={`steps ${square.position <= 24 ? 'b' : square.position <= 48 ? 'l' : square.position <= 72 ? 't' : 'r'}`} tabIndex={0} onClick={(e) => { e.stopPropagation(); e.currentTarget.focus(); }}>{reach}</em>}
      <span className="pieces" data-n={pieces.length}>{pieces.map((x) => <Piece3D key={x.id} token={x.token} color={x.color} hop={x.hop} />)}</span>
    </div>
  );
}
