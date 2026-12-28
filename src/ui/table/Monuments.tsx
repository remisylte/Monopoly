import { GROUP_COLOR, PROPERTIES } from '../../data/board';

/** [nombre, silueta en un lienzo de 48×48] */
const ART: Record<string, [string, string]> = {
  CO: ['Torre del Reloj, Cartagena', 'M6 46V28h10V18h4v-6l4-10 4 10v6h4v10h10v18H28V36q-4-6-8 0v10zM24 20a3 3 0 100 6 3 3 0 100-6z'],
  MX: ['Ángel de la Independencia', 'M10 46v-6h6v-4h5l1-22h4l1 22h5v4h6v6zM24 14l-3-4-10-4 6 7 5 1zm0 0l3-4 10-4-6 7-5 1zM24 2a3 3 0 100 6 3 3 0 100-6z'],
  BR: ['Cristo Redentor', 'M24 2a3.5 3.5 0 100 7 3.5 3.5 0 100-7zM4 11h40v4l-15 2 2 21h-14l2-21-15-2zM8 46l8-8h16l8 8z'],
  AR: ['Obelisco', 'M24 1l5 9 2 32h-14l2-32zM11 46v-4h26v4z'],
  ES: ['Sagrada Familia', 'M7 46V20l3-12 3 12v10h2V14l4-12 4 12v14h2V14l4-12 4 12v16h2V20l3-12 3 12v26H28V37q-4-7-8 0v9z'],
  IT: ['Coliseo', 'M3 46V20q9-10 26-8v5l5 1v5l11 2v21zM8 25v6h5v-6zm9-2v8h5v-8zm9 0v8h5v-8zm9 4v4h5v-4zM8 36v10h5V36zm9 0v10h5V36zm9 0v10h5V36zm9 0v10h5V36z'],
  FR: ['Torre Eiffel', 'M23 1h2l2 16 4 13 11 16h-9q-9-14-18 0H6l11-16 4-13zM20 28h8l-2-8h-4z'],
  DE: ['Puerta de Brandeburgo', 'M4 46V18h40v28h-5V24h-4v22h-5V24h-4v22h-4V24h-4v22h-5V24h-4v22zM8 18v-5h32v5zm12-5l-2-7 4 3 2-6 2 6 4-3-2 7z'],
  UK: ['Big Ben', 'M16 46V16h2l6-15 6 15h2v30zM24 19a5 5 0 100 10 5 5 0 100-10zM20 33v9h3v-9zm5 0v9h3v-9z'],
  CA: ['CN Tower', 'M23 1h2l1 16q8 1 8 5t-7 6l3 18h-12l3-18q-7-2-7-6t8-5z'],
  AU: ['Ópera de Sídney', 'M2 46v-6h44v6zM4 39q2-18 16-26-5 15 2 26zm15 0q3-24 18-32-7 18-1 32zm16 0q2-13 11-18-4 9-2 18z'],
  KR: ['Torre N de Seúl', 'M23 1h2v12h5v4h2v6h-2v4h-4l2 13q9 0 14 6H6q5-6 14-6l2-13h-4v-4h-2v-6h2v-4h5z'],
  CN: ['Perla Oriental', 'M23 1h2v7a6 6 0 010 11v6a8 8 0 010 15l5 6h-4l-2-5-2 5h-4l5-6a8 8 0 010-15v-6a6 6 0 010-11z'],
  US: ['Estatua de la Libertad', 'M33 2q4 4 0 7-4-3 0-7zM31 10h4l-4 13-4 2 6 15H15l5-20-3-6 4 2 1-6 3 5 3-4v6l3-1zM11 46v-6h26v6z'],
  CH: ['Jet d’Eau, Ginebra', 'M22 40q0-28 3-38 12 4 12 16-4-8-10-9 0 13-1 31zM2 41q11-5 22 0t22 0v5H2zM6 40l5-7 5 7z'],
  JP: ['Pagoda de Kioto', 'M23 1h2v6l12 7H29v5l12 7H29v5l15 8H32v7H16v-7H4l15-8v-5H7l12-7v-5h-8l12-7z'],
};

/** Cuatro huecos de 3 casillas por lado, en el mismo orden que los países. */
const PLACES = Object.keys(ART).map((code) => {
  const at = PROPERTIES.find((p) => p.groupId === code)!.boardPosition;
  const side = at < 24 ? 0 : at < 48 ? 1 : at < 72 ? 2 : 3;
  return { code, side, at };
});

function area(side: number, order: number): object {
  const along = side < 2 ? 19 - order * 5 : 4 + order * 5; // abajo e izquierda corren al revés
  const span = `${along} / span 3`;
  if (side === 0) return { gridRow: '23 / span 2', gridColumn: span };
  if (side === 2) return { gridRow: '2 / span 2', gridColumn: span };
  return { gridColumn: side === 1 ? '2 / span 2' : '23 / span 2', gridRow: span };
}

export function Monuments({ active }: { active?: string }) {
  return <>
    {PLACES.map(({ code, side }) => {
      const [name, d] = ART[code]!;
      const order = PLACES.filter((p) => p.side === side).findIndex((p) => p.code === code);
      return (
        <div key={code} className={`mon${active === code ? ' on' : ''}`} style={{ ...area(side, order), '--c': GROUP_COLOR[code] } as object} aria-label={name}>
          <i className="halo" /><i className="ground" />
          <div className="mon-stand"><div className="mon-figure">
            {[0, 1, 2, 3, 4].map((i) => (
              <svg key={i} viewBox="0 0 48 48" style={{ transform: `translateZ(${(i - 2) * 1.6}px)` }}>
                <path d={d} fillRule="evenodd" className={i === 4 ? 'front' : 'layer'} />
              </svg>
            ))}
          </div></div>
        </div>
      );
    })}
  </>;
}
