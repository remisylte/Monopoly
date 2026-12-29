// Mazos definitivos (32 + 32). Formato: efecto[;efecto]|texto
import type { DeckId } from '../types/game';

export interface Card { id: string; deck: DeckId; text: string; effects: string[][] }

const deck = (id: DeckId, prefix: string, list: string): Card[] =>
  list.split('\n').map((line, i) => {
    const [effects, text] = line.split('|');
    return { id: `${prefix}-${i + 1}`, deck: id, text: text!, effects: effects!.split(';').map((e) => e.split(' ')) };
  });

export const CARDS: readonly Card[] = [
  ...deck('chance', 'ch', `go|Avanza a la Salida y cobras $400 del banco.
tech|Bono de Innovación: durante 2 rondas TechCorp suma +20% extra en cada movimiento de la Bolsa.
boom|Auge Global: durante 2 rondas las subidas de la Bolsa son más fuertes.
crisis|Tormenta Bursátil: durante 2 rondas la Bolsa baja más fuerte y sube menos.
keep jailFree|Pase VIP de Cárcel (Guárdala): sales de la Cárcel sin pagar ni tirar.
keep rentExemption|Exención de Alquiler (Guárdala): PERDONA UNA RENTA. Al caer en una propiedad rival, el banco paga la renta completa al dueño y tú no pagas.
keep debtForgiveness|Perdón de Deuda (Guárdala): PERDONA DEUDA DEL BANCO. Resta hasta $3,000 de tus deudas con el banco. No sirve para rentas.
to 114|Vuelo Directo a Tokio (casilla 114). Si pasas por Salida, cobras $400.
to 103|Escala en Nueva York (casilla 103). Si pasas por Salida, cobras $400.
to 49|Viaje a París (casilla 49). Si pasas por Salida, cobras $400.
casino|Directo al Casino: avanzas al próximo Casino y tienes +10% de probabilidad al apostar allí.
jail|Arresto Express: vas directo a la Cárcel, sin pasar por Salida ni cobrar.
step -4|Retroceso Inesperado: retrocedes 4 casillas.
step 6|Salto Rápido: avanzas 6 casillas.
money 500|Premio de Lotería Digital: recibes $500 del banco.
money 300|Inversión Ángel: recibes $300 del banco.
money 200|Cashback Bancario: recibes $200 del banco.
money 150|Bonificación de Viajero: recibes $150 del banco.
money -150|Multa de Tránsito Aéreo: pagas $150 al banco.
money -300|Sanción Regulatoria: pagas $300 al banco.
money -250|Auditoría Express: pagas $250 al banco.
perProperty 50|Mantenimiento de Emergencia: pagas $50 al banco por cada propiedad que tengas (máximo $400).
score 50|Historial Impecable: tu Score sube 50 puntos.
score 30|Revisión de Crédito: tu Score sube 30 puntos.
score -50|Alerta de Riesgo: tu Score baja 50 puntos.
score -30|Atraso Reportado: tu Score baja 30 puntos.
dividends|Ronda de Dividendos: el banco te paga el 2% del valor de tus inversiones.
sector residential|Subsidio de Vivienda: recibes $100 del banco por cada propiedad residencial.
sector industrial|Incentivo Industrial: recibes $100 del banco por cada propiedad industrial.
collect 100|Regalo de la Banca: recibes $100 de cada jugador activo.
pay 100|Invitación Corporativa: pagas $100 a cada jugador activo.
money 400|Día de Suerte: recibes $400 del banco.
random 100|Sorteo: el banco te paga entre $100 y $1000.`),
  ...deck('community', 'co', `go|Avanza a la Salida y cobras $400 del banco.
money 400|Error Bancario a Favor: recibes $400 del banco.
money 250|Reembolso de Impuestos: recibes $250 del banco.
money 300|Fondo de Reserva: recibes $300 del banco.
money 200|Dividendos Comunitarios: recibes $200 del banco.
money 600|Herencia Digital: recibes $600 del banco.
money 350|Venta de Patente: recibes $350 del banco.
money 150;score 25|Premio al Buen Ciudadano: recibes $150 del banco y tu Score sube 25 puntos.
money -200|Factura Médica: pagas $200 al banco.
money -250|Tasa de Infraestructura: pagas $250 al banco.
money -150|Seguro Obligatorio: pagas $150 al banco.
perBuilding 40|Reparaciones de Ciudad: pagas $40 al banco por cada nivel construido.
money -300|Impuesto Ambiental: pagas $300 al banco.
money -100|Recargo Administrativo: pagas $100 al banco.
keep jailFree|Fianza Pagada (Guárdala): sales de la Cárcel sin pagar ni tirar.
keep rentExemption|Acuerdo Vecinal (Guárdala): PERDONA UNA RENTA. Al caer en una propiedad rival, el banco paga la renta completa al dueño y tú no pagas.
keep debtForgiveness|Rescate Financiero (Guárdala): PERDONA DEUDA DEL BANCO. Resta hasta $3,000 de tus deudas con el banco. No sirve para rentas.
jail|Directo a la Cárcel: vas directo a la Cárcel, sin pasar por Salida ni cobrar.
to 6|Visita a Bogotá (casilla 6). Si pasas por Salida, cobras $400.
to 67|Conferencia en Londres (casilla 67). Si pasas por Salida, cobras $400.
to 85|Cumbre en Seúl (casilla 85). Si pasas por Salida, cobras $400.
to 79|Paseo a Sídney (casilla 79). Si pasas por Salida, cobras $400.
collect 150|Ronda de Aporte: recibes $150 de cada jugador activo.
pay 50|Donación Comunitaria: pagas $50 a cada jugador activo.
score 40|Score en Alza: tu Score sube 40 puntos.
score 60|Crédito de Confianza: tu Score sube 60 puntos.
score -40|Baja de Calificación: tu Score baja 40 puntos.
score -60|Penalización de Crédito: tu Score baja 60 puntos.
sector commercial|Bono Comercial: recibes $100 del banco por cada propiedad comercial.
shares InfraGlobal 150|Inversión en InfraGlobal: si tienes acciones de InfraGlobal, recibes $150 en efectivo; si no, $50.
shares BioHealth 200|Inversión en BioHealth: si tienes acciones de BioHealth, recibes $200 en efectivo; si no, $50.
wealthTax 1000|Impuesto al Patrimonio: todos los jugadores con más de $1,000 en efectivo pagan $1,000 al Banco. Quienes tengan menos quedan exentos.
capital|Retorno de Capital: el banco te paga el 10% de tu saldo (mínimo $100, máximo $500).
random 100|Hallazgo: el banco te paga entre $100 y $1000.`),
];

export const CARD_BY_ID: Readonly<Record<string, Card>> = Object.fromEntries(CARDS.map((c) => [c.id, c]));
