// Tablero definitivo de 83 casillas. Solo datos.
import type { PropertyDefinition, Sector } from '../types/game';

export type SquareType =
  | 'go' | 'jail' | 'goToJail' | 'parking' | 'property'
  | 'casino' | 'market' | 'chance' | 'community' | 'tax';

export interface Square {
  position: number;
  type: SquareType;
  name: string;
  propertyId?: string;
  taxAmount?: number;
}

const GROUPS = `
CO|#8B5A2B|r|100|Medellín:180,Cartagena:200,Bogotá:220
MX|#7DD3FC|r|100|Guadalajara:240,Monterrey:260,CDMX:280
BR|#F472B6|r|150|Salvador:300,Río de Janeiro:320,São Paulo:340
AR|#FB923C|r|150|Mendoza:350,Córdoba:370,Buenos Aires:390
ES|#EF4444|c|200|Valencia:400,Barcelona:420,Madrid:440
IT|#FACC15|c|200|Florencia:460,Milán:480,Roma:500
FR|#22C55E|c|250|Lyon:520,Marsella:540,París:560
DE|#2563EB|i|250|Hamburgo:580,Múnich:600,Berlín:620
UK|#2DD4BF|c|300|Edimburgo:640,Mánchester:660,Londres:680
CA|#8B5CF6|i|300|Montreal:700,Vancouver:720,Toronto:740
AU|#FF7F6E|r|350|Brisbane:760,Melbourne:780,Sídney:800
KR|#A3E635|i|350|Incheon:820,Busan:840,Seúl:860
CN|#6366F1|i|400|Shenzhen:880,Pekín:910,Shanghái:940
US|#BE123C|c|400|Chicago:960,Los Ángeles:990,Nueva York:1020
CH|#CBD5E1|c|450|Ginebra:1080,Zúrich:1140
JP|#EAB308|i|500|Kioto:1200,Tokio:1280`.split('\n').filter(Boolean).map((line) => line.split('|'));
export const GROUP_COLOR: Readonly<Record<string, string>> = Object.fromEntries([...GROUPS.map((g) => [g[0]!, g[1]!]), ['TR', '#94a3b8'], ['EG', '#D97706'], ['VN', '#84CC16'], ['MA', '#B91C5C'], ['TH', '#14B8A6'], ['IN', '#F59E0B'], ['CL', '#3B82F6'], ['RU', '#9F1239'], ['GR', '#38BDF8'], ['TU', '#E11D48'], ['NO', '#64748B'], ['AE', '#059669']]);
const SECTORS: Record<string, Sector> = { r: 'residential', c: 'commercial', i: 'industrial' };
const CITIES = GROUPS.flatMap(([code, , sector, cost, list]) =>
  list!.split(',').map((item) => {
    const [name, price] = item.split(':');
    return { code: code!, sector: SECTORS[sector!]!, cost: Number(cost), name: name!, price: Number(price) };
  }));

// P propiedad, A arca, S suerte, M bolsa, C casino, 1-4 impuestos, J cárcel, E estacionamiento, I ir a la cárcel
const LAYOUT = 'GPAP1PSPMPPCPAPPSPPPJPSPPMPAPP2CPSPPAPPPEPSPPMPAPPCPSPP3APPPIPSPPMPAPPCPSP4AMPSPASA';
const LABELS: Record<string, [SquareType, string, number?]> = {
  G: ['go', 'Salida'], J: ['jail', 'Cárcel / De visita'], E: ['parking', 'Estacionamiento'], I: ['goToJail', 'Ir a la cárcel'],
  C: ['casino', 'Casino'], M: ['market', 'Bolsa / Dividendos'], S: ['chance', 'Suerte'], A: ['community', 'Arca Comunal'],
  1: ['tax', 'Impuesto Digital', 150], 2: ['tax', 'Impuesto Corporativo', 250],
  3: ['tax', 'Impuesto de Patrimonio', 300], 4: ['tax', 'Impuesto de Lujo', 400],
};

const squares: Square[] = [];
const properties: PropertyDefinition[] = [];

// Ampliación a 125: países nuevos (N) y casillas de acción, justo antes de cada esquina.
const NEW_CITIES = `
EG|#D97706|r|El Cairo,Alejandría
VN|#84CC16|c|Hanói,Ho Chi Minh
MA|#B91C5C|r|Marrakech,Casablanca
TH|#14B8A6|c|Bangkok,Phuket
IN|#F59E0B|i|Bombay,Nueva Delhi,Bangalore
CL|#3B82F6|r|Santiago,Valparaíso
RU|#9F1239|i|Moscú,San Petersburgo,Kazán
GR|#38BDF8|c|Atenas,Santorini
TU|#E11D48|r|Estambul,Capadocia
NO|#64748B|i|Oslo,Bergen
AE|#059669|c|Dubái,Abu Dabi`.trim().split('\n').map((line) => line.split('|'))
  .flatMap(([code, , sector, list]) => list!.split(',').map((name) => ({ code: code!, sector: SECTORS[sector!]!, name })));
const EXTRA = ['NNSNNNN', 'NNNNNNN', 'NNNANNM', 'NNSNNCNNM'];

const BASE = [...LAYOUT].flatMap((c, i) => (i < 60 && [3, 8, 13, 18].includes(i % 20) ? [c, 'T'] : [c]));
// J, E e I cierran los tres primeros lados; el cuarto termina antes de Salida.
let side = 0;
const FULL = [...BASE.flatMap((c) => ('JEI'.includes(c) ? [...EXTRA[side++]!, c] : [c])), ...EXTRA[3]!];
const TRANSPORTS = ['🚆 Tren Norte', '🚌 Bus Central', '✈ Aeropuerto El Dorado', '🚆 Tren Sur', '🚌 Bus Norte', '✈ Aeropuerto Barajas',
  '🚆 Tren Este', '🚌 Bus Sur', '✈ Aeropuerto Heathrow', '🚆 Tren Oeste', '🚌 Bus Express', '✈ Aeropuerto Narita',
  '🚢 Puerto de Cartagena', '⚓ Puerto de Róterdam', '🚢 Puerto de Singapur', '⚓ Puerto de Shanghái'];
// 4 puertos repartidos por el lado derecho (después de "Ir a la cárcel").
for (const i of [97, 106, 115, 124]) FULL.splice(i, 0, 'T');
// Esquinas en 32, 64 y 96: lados de 31, 31, 31 y 32 casillas.
for (const [from, to] of [[31, 32], [62, 64], [93, 96]] as const) FULL.splice(to, 0, ...FULL.splice(from, 1));
let cities = 0, transports = 0, extras = 0, inChunk = 0, last = { price: 180, cost: 100 };

FULL.forEach((code, position) => {
  if (code === 'T') {
    const n = transports++;
    const def: PropertyDefinition = { id: `tr-${n + 1}`, name: TRANSPORTS[n]!, boardPosition: position, sector: 'transport', groupId: 'TR',
      price: 300, mortgageValue: 150, buildingCost: 0, rentByLevel: TRANSPORTS.map((_, i) => 75 * (i + 1)) };
    properties.push(def);
    squares.push({ position, type: 'property', name: def.name, propertyId: def.id });
    return;
  }
  if (code === 'N') {
    // Precio intermedio entre la ciudad anterior y la siguiente del recorrido.
    let left = 0;
    for (let i = position; i < FULL.length && FULL[i] !== 'P'; i++) if (FULL[i] === 'N') left++;
    const next = CITIES[cities]?.price ?? last.price + 10 * left + 10;
    const price = Math.round((last.price + (next - last.price) / (left + 1)) / 10) * 10;
    const { code: groupId, sector, name } = NEW_CITIES[extras++]!;
    last = { price, cost: last.cost };
    addCity(`prop-${CITIES.length + extras}`, name, position, sector, groupId, price, last.cost);
    return;
  }
  if (code !== 'P') {
    const [type, name, taxAmount] = LABELS[code]!;
    squares.push({ position, type, name, ...(taxAmount ? { taxAmount } : {}) });
    return;
  }
  const city = CITIES[cities++]!;
  last = { price: city.price, cost: city.cost };
  addCity(`prop-${String(cities).padStart(2, '0')}`, city.name, position, city.sector, city.code, city.price, city.cost);
});

function addCity(id: string, name: string, position: number, sector: Sector, groupId: string, price: number, buildingCost: number) {
  const base = Math.round(price * 0.08);
  const def: PropertyDefinition = {
    id, name, boardPosition: position, sector, groupId, price, mortgageValue: price / 2, buildingCost,
    rentByLevel: [...[1, 4, 10, 18, 28, 40, 55].map((m) => base * m), Math.round((10000 * price) / 1280)], // 6 = 2 hoteles, 7 = Penthouse
  };
  properties.push(def);
  squares.push({ position, type: 'property', name, propertyId: def.id });
}

export const BOARD: readonly Square[] = squares;
export const PROPERTIES: readonly PropertyDefinition[] = properties;
export const PROPERTY_BY_ID: Readonly<Record<string, PropertyDefinition>> =
  Object.fromEntries(properties.map((p) => [p.id, p]));
