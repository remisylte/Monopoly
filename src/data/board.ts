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
export const GROUP_COLOR: Readonly<Record<string, string>> = Object.fromEntries(GROUPS.map((g) => [g[0]!, g[1]!]));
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

[...LAYOUT].forEach((code, position) => {
  if (code !== 'P') {
    const [type, name, taxAmount] = LABELS[code]!;
    squares.push({ position, type, name, ...(taxAmount ? { taxAmount } : {}) });
    return;
  }
  const city = CITIES[properties.length]!;
  const base = Math.round(city.price * 0.08);
  const def: PropertyDefinition = {
    id: `prop-${String(properties.length + 1).padStart(2, '0')}`,
    name: city.name, boardPosition: position, sector: city.sector, groupId: city.code,
    price: city.price, mortgageValue: city.price / 2, buildingCost: city.cost,
    rentByLevel: [...[1, 4, 10, 18, 28, 40, 55].map((m) => base * m), Math.round((10000 * city.price) / 1280)], // 6 = 2 hoteles, 7 = Penthouse
  };
  properties.push(def);
  squares.push({ position, type: 'property', name: def.name, propertyId: def.id });
});

export const BOARD: readonly Square[] = squares;
export const PROPERTIES: readonly PropertyDefinition[] = properties;
export const PROPERTY_BY_ID: Readonly<Record<string, PropertyDefinition>> =
  Object.fromEntries(properties.map((p) => [p.id, p]));
