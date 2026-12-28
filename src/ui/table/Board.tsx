import { calculateRent } from '../../engine/rentAndDividends';
import { useEffect, useRef, useState } from 'react';
import type { GameState } from '../../types/game';
import { BOARD, PROPERTY_BY_ID } from '../../data/board';
import { Tile } from './Tile';
import { TitleCard } from './Cards';
import { useCamera } from './camera';
import { Monuments } from './Monuments';
import { CenterTable } from './CenterTable';

/** Anillo de 83: tres lados con 19 casillas y el de Tokio → Salida con 22, algo más bajas. */
const cell = (i: number): [number, number] =>
  i <= 24 ? [25, 25 - i] : i <= 48 ? [49 - i, 1] : [1, i - 47];
const LAST_CORNER = 72;
const clamp = (n: number) => Math.min(84, Math.max(30, Math.round(n)));
const TILT = 22;
const DEPTH = 1400;
const DESKTOP = '(min-width:1024px)';

export function Board({ g, playerId, colorOf, focus, onMoving }: {
  g: GameState; playerId: string; colorOf: (id: string) => string; focus: number; onMoving: (moving: boolean) => void;
}) {
  const [zoom, setZoom] = useState(48);
  const [desktop, setDesktop] = useState(() => matchMedia(DESKTOP).matches);
  const [area, setArea] = useState({ w: 0, h: 0 });
  const box = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const { walk, release } = useCamera(g, desktop, box, layer, onMoving);
  const shownAt = (x: string) => (walk?.player === x ? walk.at : g.players[x]!.position);
  const pinch = useRef(0);
  const [open, setOpen] = useState<number | null>(null);
  const [tip, setTip] = useState<{ i: number; x: number; y: number } | null>(null);
  const position = g.players[playerId]!.position;
  const rollId = g.lastRoll?.rollId;
  const size = desktop ? 48 : zoom;

  useEffect(() => {
    const query = matchMedia(DESKTOP);
    const change = () => setDesktop(query.matches);
    query.addEventListener('change', change);
    const observer = new ResizeObserver(([e]) => setArea({ w: e!.contentRect.width, h: e!.contentRect.height }));
    observer.observe(box.current!);
    return () => { query.removeEventListener('change', change); observer.disconnect(); };
  }, []);

  // Escritorio: medir la proyección inclinada para que entren los 4 lados.
  const side = 25 * size + 24 * 2 + 64;
  const sin = Math.sin((TILT * Math.PI) / 180);
  const cos = Math.cos((TILT * Math.PI) / 180);
  const near = DEPTH / (DEPTH - (side / 2) * sin);
  const far = DEPTH / (DEPTH + (side / 2) * sin);
  const top = -(side / 2) * cos * far;
  const bottom = (side / 2) * cos * near;
  const scale = Math.min(area.w / (side * near), area.h / (bottom - top)) * 0.98;

  const scrollTo = (selector: string) => {
    if (desktop) return;
    box.current?.querySelector(selector)?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
  };
  useEffect(() => { if (!walk) scrollTo(`#sq-${position}`); }, [playerId, desktop, zoom]);
  useEffect(() => {
    if (!focus) return;
    release();
    scrollTo(`#sq-${position}`);
    box.current?.querySelector(`#sq-${position}`)?.animate([{ filter: 'brightness(3)' }, { filter: 'none' }], { duration: 600, iterations: 2 });
  }, [focus]);

  const distance = (t: { [i: number]: { clientX: number; clientY: number } }) =>
    Math.hypot(t[0]!.clientX - t[1]!.clientX, t[0]!.clientY - t[1]!.clientY);

  // Del jugador en turno (todos los ven), antes de tirar. En la cárcel (intentos 1 y 2) solo te mueven los dobles: pares.
  const stepsTo = (to: number) => {
    const me = g.players[playerId]!;
    const n = (to - position + BOARD.length) % BOARD.length;
    if (g.phase !== 'roll' || me.isBankrupt || n < 2 || n > 24) return 0;
    return me.inJail && me.jailTurns < 2 && n % 2 ? 0 : n;
  };

  const tile = (s: (typeof BOARD)[number], style: object) => {
    const state = s.propertyId ? g.properties[s.propertyId] : undefined;
    return (
                <Tile key={s.position} square={s} state={state} size={size} style={style}
                  owner={state?.ownerId ? colorOf(state.ownerId) : undefined} active={s.position === shownAt(playerId)} reach={stepsTo(s.position)} onClick={() => setOpen(s.position)}
                  onHover={desktop ? (e) => setTip(e ? { i: s.position, x: e.clientX, y: e.clientY } : null) : undefined}
                  pieces={g.turnOrder.filter((x) => !g.players[x]!.isBankrupt && shownAt(x) === s.position)
                    .map((x) => ({ id: x, token: g.players[x]!.tokenId, color: colorOf(x), hop: walk?.player === x }))} />
    );
  };

  return (
    <div className="mesa">
      <div className="tools">
        <button onClick={() => { release(); scrollTo('.tray'); }}>Centro</button>
        {!desktop && <><button aria-label="Alejar" onClick={() => { release(); setZoom(clamp(zoom - 12)); }}>−</button>
        <button aria-label="Acercar" onClick={() => { release(); setZoom(clamp(zoom + 12)); }}>+</button></>}
      </div>
      {open !== null && (() => {
        const sq = BOARD[open]!;
        const st = sq.propertyId ? g.properties[sq.propertyId] : undefined;
        return <div className="overlay buy" onClick={() => setOpen(null)}><div>
          {st ? <><TitleCard id={st.propertyId} level={st.buildingLevel} />
            <p><b>${PROPERTY_BY_ID[st.propertyId]!.price} · {st.ownerId ? `Ocupada por ${g.players[st.ownerId]!.name}` : 'Disponible'}{st.isMortgaged && ' · hipotecada'}</b></p></>
            : <article className="title-card"><header><b>{sq.name}</b></header><p>{sq.type === 'market' ? 'Al caer, tus inversiones se duplican.' : sq.type === 'casino' ? 'Al caer, +10% de probabilidad al apostar.' : sq.taxAmount ? `Pagas $${sq.taxAmount} al banco.` : 'Casilla especial: no se compra.'}</p></article>}
          <button className="main">Cerrar</button>
        </div></div>;
      })()}
      {tip && (() => {
        const square = BOARD[tip.i]!;
        const st = square.propertyId ? g.properties[square.propertyId] : undefined;
        return <div className="tip" style={{ left: tip.x > innerWidth - 280 ? tip.x - 262 : tip.x + 16, top: Math.max(8, Math.min(tip.y - 60, innerHeight - 440)) }}>
          {st ? <>
            <TitleCard id={st.propertyId} level={st.buildingLevel} />
            <p>Renta actual: {st.isMortgaged ? 'hipotecada' : `$${calculateRent(g, st.propertyId, '')}`} · {g.players[st.ownerId ?? '']?.name ?? 'banco'}</p>
          </> : <p><b>{square.name}</b></p>}
        </div>;
      })()}
      <div className="scroll" ref={box} onPointerDown={release} onWheel={release}
        onTouchStart={(e) => { if (e.touches.length === 2) pinch.current = distance(e.touches); }}
        onTouchMove={(e) => {
          if (e.touches.length !== 2 || !pinch.current) return;
          const now = distance(e.touches);
          if (Math.abs(now / pinch.current - 1) > 0.08) { setZoom(clamp((zoom * now) / pinch.current)); pinch.current = now; }
        }}>
        <div className="cam" ref={layer}><div className="fit" style={desktop ? { width: side, height: side, marginLeft: -side / 2, marginTop: -side / 2,
          transform: `translateY(${(-(top + bottom) / 2) * scale}px) scale(${scale})` } : undefined}>
          <div className="board" style={{ gridTemplate: `repeat(25,${size}px)/repeat(25,${size}px)`, fontSize: size / 5 }}>
            {BOARD.slice(0, LAST_CORNER + 1).map((s) => {
              const [row, column] = cell(s.position);
              return tile(s, { gridRow: row, gridColumn: column });
            })}
            <div className="side">{BOARD.slice(LAST_CORNER + 1).map((s) => tile(s, {}))}</div>
            <Monuments active={walk ? undefined : PROPERTY_BY_ID[BOARD[position]!.propertyId ?? '']?.groupId} />
            <CenterTable g={g} />
          </div>
        </div></div>
      </div>
    </div>
  );
}
