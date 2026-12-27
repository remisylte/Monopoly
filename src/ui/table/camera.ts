import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { GameState } from '../../types/game';
import { HOLD_MS, READ_MS, STEP_MS, walkPath } from './path';

export function useCamera(g: GameState, desktop: boolean, frame: RefObject<HTMLDivElement>,
  cam: RefObject<HTMLDivElement>, onMoving: (moving: boolean) => void) {
  const [walk, setWalk] = useState<{ player: string; at: number } | null>(null);
  const seen = useRef({ roll: g.lastRoll?.rollId, positions: {} as Record<string, number> });
  const timers = useRef<number[]>([]);
  const manual = useRef(false);
  const target = useRef('');

  /** Centra un elemento con translate + scale; funciona también a media transición. */
  const focus = (selector: string, zoom: number | 'tile') => {
    const view = frame.current;
    const layer = cam.current;
    const el = view?.querySelector(selector);
    if (manual.current || !view || !layer || !el) return;
    target.current = selector;
    const now = new DOMMatrix(getComputedStyle(layer).transform);
    const box = layer.getBoundingClientRect();
    const item = el.getBoundingClientRect();
    const port = view.getBoundingClientRect();
    const x = (item.left + item.width / 2 - box.left) / now.a;
    const y = (item.top + item.height / 2 - box.top) / now.a;
    const k = zoom === 'tile' ? (desktop ? Math.min(3, Math.max(1.6, 120 / (item.width / now.a))) : 1.3) : zoom;
    view.classList.add('filming');
    layer.style.transform = `translate(${port.left + port.width / 2 - (box.left - now.e) - k * x}px, ${port.top + port.height / 2 - (box.top - now.f) - k * y}px) scale(${k})`;
  };

  const overview = () => {
    if (cam.current) cam.current.style.transform = '';
    frame.current?.classList.remove('filming');
  };

  /** El usuario toma el control: la ficha sigue andando, la cámara ya no. */
  const release = () => {
    if (manual.current || !cam.current?.style.transform) { manual.current = true; return; }
    manual.current = true;
    const view = frame.current!;
    if (!desktop) {
      // Se conserva a la vista la casilla enfocada antes de quitar la transformación.
      cam.current.style.transition = 'none';
      overview();
      view.querySelector(target.current)?.scrollIntoView({ block: 'center', inline: 'center' });
      cam.current.getBoundingClientRect();
      cam.current.style.transition = '';
    } else overview();
  };

  useLayoutEffect(() => {
    const roll = g.lastRoll;
    const before = seen.current;
    seen.current = { roll: roll?.rollId, positions: Object.fromEntries(Object.values(g.players).map((p) => [p.id, p.position])) };
    if (!roll || roll.rollId === before.roll) return;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    manual.current = false;
    const player = g.players[roll.playerId]!;
    const from = before.positions[player.id] ?? player.position;
    const path = matchMedia('(prefers-reduced-motion:reduce)').matches ? [] : walkPath(from, roll.total, player.position, player.inJail);
    const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
    setWalk({ player: player.id, at: path.length ? from : player.position });
    onMoving(true);
    if (desktop) overview(); else focus('.tray', 1);
    later(READ_MS, () => focus(`#sq-${path.length ? from : player.position}`, 'tile'));
    path.forEach((at, i) => later(READ_MS + 300 + i * STEP_MS, () => { setWalk({ player: player.id, at }); focus(`#sq-${at}`, 'tile'); }));
    later(READ_MS + 300 + path.length * STEP_MS + HOLD_MS, () => {
      setWalk(null);
      onMoving(false);
      // En móvil la vista general es el desplazamiento normal, ya sobre el destino.
      if (!desktop && !manual.current) release();
      else overview();
    });
  });

  useEffect(() => () => { timers.current.forEach(clearTimeout); onMoving(false); }, []);

  return { walk, release };
}
