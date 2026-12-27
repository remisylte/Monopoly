import type { GameState } from '../../types/game';
import { netWorth, voters } from '../../engine/endGame';

export function VoteModal({ g, seats, vote }: { g: GameState; seats: string[]; vote: (player: string, end: boolean) => void }) {
  const people = voters(g);
  const ranking = g.turnOrder.filter((id) => !g.players[id]!.isBankrupt).sort((a, b) => netWorth(g, b) - netWorth(g, a));
  return (
    <div className="overlay vote" role="dialog">
      <div>
        <h2>Ronda {g.round - 1} completada. ¿Terminamos la partida?</h2>
        {ranking.map((id) => <div className="row" key={id}><span>{g.players[id]!.name}</span><b>${netWorth(g, id).toLocaleString('es')}</b></div>)}
        <p>Para terminar hace falta más de la mitad. Si no, se vuelve a votar en 5 rondas.</p>
        {people.map((id) => (
          <div className="row" key={id}>
            <span>{g.players[id]!.name}</span>
            {g.vote![id] !== undefined ? <span>✓ Ya votó</span>
              : seats.includes(id) ? <span><button className="main" onClick={() => vote(id, true)}>Terminar</button><button onClick={() => vote(id, false)}>Seguir</button></span>
              : <span>Pendiente…</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
