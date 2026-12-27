const Svg = ({ children, label, box = '0 0 24 24' }: { children: any; label?: string; box?: string }) => (
  <svg viewBox={box} className="art" aria-label={label} stroke="#1b1b28" strokeWidth=".7" strokeLinejoin="round">{children}</svg>
);
const P = ({ d, c }: { d: string; c: string }) => <path d={d} fill={c} />;

export const ICONS: Record<string, any> = {
  go: <Svg><P c="#e11d48" d="M2 9h11V3l9 9-9 9v-6H2z" /></Svg>,
  jail: <Svg><circle cx="7" cy="14" r="5" fill="none" stroke="#64748b" strokeWidth="2.6" /><circle cx="17" cy="14" r="5" fill="none" stroke="#64748b" strokeWidth="2.6" /><P c="#94a3b8" d="M8 7h8v3H8z" /></Svg>,
  goToJail: <Svg><P c="#1d4ed8" d="M4 11q0-7 8-7t8 7z" /><P c="#111827" d="M3 11h18l-2 4H5z" /><P c="#facc15" d="M12 5l2 4h-4z" /></Svg>,
  parking: <Svg><P c="#ef4444" d="M2 17v-4l3-1 3-5h8l3 5 3 1v4z" /><circle cx="7" cy="18" r="2.5" fill="#111" /><circle cx="17" cy="18" r="2.5" fill="#111" /></Svg>,
  casino: <Svg><P c="#fff" d="M2 8h11v11H2z" /><P c="#f43f5e" d="M12 3l10 3-3 10-7-2z" /><circle cx="5" cy="11" r="1" /><circle cx="10" cy="16" r="1" /><circle cx="17" cy="9" r="1.2" fill="#fff" /></Svg>,
  market: <Svg><P c="#22c55e" d="M3 21v-6h4v6zM10 21V10h4v11zM17 21V6h4v15z" /><P c="#facc15" d="M2 12l7-7 4 3 6-6 2 4-1-6z" /></Svg>,
  chance: <Svg><text x="12" y="21" textAnchor="middle" fontSize="25" fontWeight="900" fill="#f97316" stroke="#7c2d12">?</text></Svg>,
  community: <Svg><P c="#92400e" d="M3 11h18v10H3z" /><P c="#b45309" d="M3 11q0-7 9-7t9 7z" /><P c="#facc15" d="M10 10h4v5h-4zM5 3h3v3H5zM16 2h3v3h-3z" /></Svg>,
  tax: <Svg><P c="#4ade80" d="M2 10h15v10H2z" /><circle cx="9.5" cy="15" r="2.5" fill="#166534" /><P c="#f97316" d="M17 2q7 7 3 13-3 3-6 0-2-4 2-7 0 3 2 3 2-4-1-9z" /></Svg>,
};

const House = () => <Svg><P c="#22c55e" d="M4 11l6-5 6 5v10H4z" /><P c="#15803d" d="M16 11l4-2v9l-4 3z" /><P c="#166534" d="M2 12l8-8 4-2 8 7-6 3-6-6z" /></Svg>;
const Hotel = () => <Svg><P c="#ef4444" d="M4 6h11v16H4z" /><P c="#991b1b" d="M15 6l5-3v15l-5 4z" /><P c="#fca5a5" d="M4 6l5-3h11l-5 3z" /><P c="#fef08a" d="M6 9h3v3H6zm5 0h3v3h-3zM6 14h3v3H6zm5 0h3v3h-3z" /></Svg>;
const Penthouse = () => <Svg><P c="#fbbf24" d="M5 11h10v11H5z" /><P c="#b45309" d="M15 11l4-2v10l-4 3z" /><P c="#fde047" d="M5 9L4 2l4 3 3-4 3 4 4-3-1 7z" /><P c="#fff7ae" d="M8 14h4v8H8z" /></Svg>;

/** 1–4 casas, 5 = un hotel, 6 = dos hoteles, 7 = Penthouse. */
export function Buildings({ level }: { level: number }) {
  if (!level) return null;
  if (level === 7) return <span className="builds pent" aria-label="Penthouse"><Penthouse /></span>;
  return (
    <span className="builds">
      {Array.from({ length: level >= 5 ? level - 4 : level }, (_, i) => (level >= 5 ? <Hotel key={i} /> : <House key={i} />))}
    </span>
  );
}
