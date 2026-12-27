/** Dodecaedro CSS: 12 caras pentagonales. La cara frontal muestra el resultado. */
const FACES = [
  'translateZ(var(--r))',
  ...[36, 108, 180, 252, 324].map((a) => `rotateZ(${a}deg) rotateX(63.435deg) translateZ(var(--r))`),
  ...[0, 72, 144, 216, 288].map((a) => `rotateZ(${a}deg) rotateX(116.565deg) translateZ(var(--r)) rotateZ(180deg)`),
  'rotateX(180deg) translateZ(var(--r))',
];
const LIGHT = [1.15, 1, 0.82, 0.65, 0.72, 0.92, 0.6, 0.5, 0.55, 0.7, 0.62, 0.45];

export function Die({ value, second }: { value: number | null; second?: boolean }) {
  const others = Array.from({ length: 12 }, (_, i) => i + 1).filter((n) => n !== value);
  return (
    <div className={`die-scene${second ? ' second' : ''}`}>
      <div className="shadow" />
      <div className="die-hop"><div className="die">
        {FACES.map((transform, i) => (
          <div className="face" key={i} style={{ transform, filter: `brightness(${LIGHT[i]})` }}>
            <span>{i === 0 ? value ?? '?' : others[i - 1]}</span>
          </div>
        ))}
      </div></div>
    </div>
  );
}
