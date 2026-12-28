import type { GameState } from '../../types/game';
import { Die } from './Die';
import { ICONS } from './art';

/** Mazos y 2d12: muestran la última tirada guardada en la partida. */
export function CenterTable({ g }: { g: GameState }) {
  const roll = g.lastRoll;
  return (
    <div className="center">
      <div className="logo"><small>★ EDICIÓN MUNDIAL ★</small>RUINA<b>&amp; FORTUNA</b></div>
      <div className="decks">
        <div className="deck chance">{ICONS.chance}Suerte<small>{g.decks.chance.length}</small></div>
        <div className="deck community">{ICONS.community}Arca Comunal<small>{g.decks.community.length}</small></div>
      </div>
      {/* La clave por rollId repite la animación aunque salgan los mismos números. */}
      <div className="tray" key={roll?.rollId ?? 0}>
        <Die value={roll?.die1 ?? null} />
        <Die value={roll?.die2 ?? null} second />
      </div>
      <p className="total" key={`t${roll?.rollId ?? 0}`}>
        {roll ? `${g.players[roll.playerId]!.name}: ${roll.total}${roll.isDoubles ? ' · ¡dobles!' : ''}` : '2d12'}
      </p>
    </div>
  );
}
