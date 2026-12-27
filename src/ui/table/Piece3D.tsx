import { TOKENS } from '../tokens';

const DEPTH = 6; // capas que dan el grosor

/** Ficha extruida sobre pedestal. La sombra queda en el suelo y el resto se mantiene erguido. */
export function Piece3D({ token, color, hop }: { token?: string; color: string; hop?: boolean }) {
  const d = TOKENS[token ?? 'casa']![2];
  return (
    <span className={`piece${hop ? ' hopping' : ''}`} style={{ '--c': color } as object} aria-label={TOKENS[token ?? 'casa']![1]}>
      <i className="floor" />
      <span className="stand">
        <span className="lift">
          <i className="base" />
          <span className="figure">
            {Array.from({ length: DEPTH }, (_, i) => {
              const front = i === DEPTH - 1;
              return (
                <svg key={i} viewBox="0 0 24 24" style={{ transform: `translateZ(${(i - DEPTH / 2) * 0.6}px)` }}>
                  <path d={d} fillRule="evenodd" fill={color} style={{ filter: front ? undefined : `brightness(${0.4 + i * 0.07})` }} />
                  {front && <>
                    <linearGradient id="gloss" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0" stopColor="#fff" stopOpacity=".85" /><stop offset=".5" stopColor="#fff" stopOpacity="0" />
                    </linearGradient>
                    <path d={d} fillRule="evenodd" fill="url(#gloss)" stroke="#fff" strokeWidth=".7" />
                  </>}
                </svg>
              );
            })}
          </span>
        </span>
      </span>
    </span>
  );
}
