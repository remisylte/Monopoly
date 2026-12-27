import { useState } from 'react';
import { COMPANIES, type CompanyId, type GameState } from '../../types/game';

const W = 340, H = 170, PLOT = 290;

export function MarketChart({ g, company, select }: { g: GameState; company: CompanyId; select: (c: CompanyId) => void }) {
  const [help, setHelp] = useState(false);
  const candles = g.marketHistory?.[company] ?? [];
  const last = candles[candles.length - 1];
  const base = candles[Math.max(0, candles.length - 6)];
  const change = last && base ? (last.close / base.close - 1) * 100 : 0;
  const [trend, tone] = change > 3 ? ['Subiendo', 'up'] : change < -3 ? ['Bajando', 'down'] : ['Estable', 'flat'];

  const closes = candles.map((c) => c.close);
  const max = Math.max(...closes, 1) * 1.03;
  const min = Math.min(...closes, max) * 0.97;
  const y = (v: number) => 8 + ((max - v) / (max - min || 1)) * (H - 16);
  const x = (i: number) => (i / Math.max(1, closes.length - 1)) * PLOT;
  const line = closes.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');

  return (
    <div className="market">
      <div className="market-tabs">
        {(Object.keys(COMPANIES) as CompanyId[]).map((c) => <button key={c} className={c === company ? 'main' : ''} onClick={() => select(c)}>{c}</button>)}
      </div>
      {last ? <>
        <div className="market-summary">
          <b>{last.close.toFixed(2)}</b>
          <span className={change >= 0 ? 'up' : 'down'}>{change >= 0 ? '▲' : '▼'} {Math.abs(change).toFixed(1)}%</span>
          <span className={`trend ${tone}`}>{trend}</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${company}: ${trend}`}>
          {[0.2, 0.4, 0.6, 0.8].map((f) => <path key={f} className="grid" d={`M0 ${H * f}H${PLOT}M${PLOT * f} 0V${H}`} />)}
          <g className={tone}>
            <defs><linearGradient id="market-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" className="fade" stopOpacity=".45" /><stop offset="1" className="fade" stopOpacity="0" />
            </linearGradient></defs>
            <path d={`${line} L${PLOT},${H} L0,${H} Z`} fill="url(#market-fill)" />
            <path className="price-line" d={line} />
            <path className="now" d={`M0 ${y(last.close)}H${PLOT}`} />
            <circle cx={PLOT} cy={y(last.close)} r="3.5" />
            <rect x={PLOT + 4} y={y(last.close) - 9} width={W - PLOT - 4} height="18" rx="4" />
            <text x={(W + PLOT) / 2 + 2} y={y(last.close) + 4}>{last.close.toFixed(2)}</text>
          </g>
        </svg>
        <div className="market-legend">
          <span>Últimas {candles.length} rondas · % de las últimas 5</span>
          <button aria-label="Explicación de la gráfica" aria-expanded={help} onClick={() => setHelp(!help)}>ⓘ</button>
        </div>
        {help && <p className="market-help">La línea muestra cómo ha cambiado el precio. Verde: subiendo. Rojo: bajando. Cyan: estable.
          El precio cambia una vez por ronda y lo que invertiste cambia igual. Puede haber rachas, pero giran sin avisar.</p>}
      </> : <p>Aún no hay movimientos del mercado.</p>}
    </div>
  );
}
