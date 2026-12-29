export const PLAYER_COLORS = ['#e5484d', '#3b82f6', '#22a06b', '#d97706', '#A370F7', '#00FFFF', '#ff4fc3', '#fde047'];

export const TOKENS: Record<string, [string, string, string]> = {
  barco: ['Transporte', 'Velero', 'M3 16h18l-3 4H6zM12 3v11H5z'],
  jet: ['Transporte', 'Jet', 'M2 13l8-2 4-8h2l-2 8 7 1v2l-7 1 2 6h-2l-4-6-8-1z'],
  tren: ['Transporte', 'Tren', 'M3 17V9h11q7 2 7 8zM5 19h3v2H5zM15 19h3v2h-3z'],
  auto: ['Transporte', 'Deportivo', 'M2 16v-3l5-1 3-4h6l3 4 3 1v3h-3a2 2 0 00-4 0H9a2 2 0 00-4 0z'],
  tarjeta: ['Tecnología y Finanzas', 'Tarjeta', 'M2 6h20v12H2zm3 4v4h5v-4z'],
  grafico: ['Tecnología y Finanzas', 'Gráfico', 'M3 21v-7h4v7zm7 0V9h4v12zm7 0V3h4v18z'],
  moneda: ['Tecnología y Finanzas', 'Moneda', 'M12 2l9 5v10l-9 5-9-5V7zm0 6l-4 4 4 4 4-4z'],
  maletin: ['Tecnología y Finanzas', 'Maletín', 'M9 4h6v3h6v13H3V7h6zm2 2v1h2V6z'],
  torre: ['Inmobiliaria', 'Torre', 'M6 22V5l6-3 6 3v17zm3-14v2h6V8zm0 5v2h6v-2z'],
  casa: ['Inmobiliaria', 'Casita', 'M12 3l10 8h-3v10H5V11H2z'],
  llave: ['Inmobiliaria', 'Llave', 'M8 7a5 5 0 104 8h3v3h3v-3h3v-4h-9a5 5 0 00-4-4zm0 3a2 2 0 110 4 2 2 0 010-4z'],
  dado: ['Suerte', 'Dado d12', 'M12 2l10 7-4 12H6L2 9zm0 5l-5 4 2 6h6l2-6z'],
  ficha: ['Suerte', 'Ficha', 'M12 2a10 10 0 110 20 10 10 0 010-20zm0 5a5 5 0 100 10 5 5 0 000-10z'],
  estrella: ['Suerte', 'Estrella', 'M12 2l3 7h7l-6 5 2 8-6-5-6 5 2-8-6-5h7z'],
};
export const Token = ({ id, color, size = 18 }: { id?: string; color: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color} fillRule="evenodd" aria-label={TOKENS[id ?? '']?.[1]}>
    <path d={TOKENS[id ?? 'casa']![2]} />
  </svg>
);
