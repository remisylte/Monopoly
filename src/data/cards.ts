// Mazos definitivos (32 + 32). Formato: efecto[;efecto]|texto
import type { DeckId } from '../types/game';

export interface Card { id: string; deck: DeckId; text: string; effects: string[][] }

const deck = (id: DeckId, prefix: string, list: string): Card[] =>
  list.split('\n').map((line, i) => {
    const [effects, text] = line.split('|');
    return { id: `${prefix}-${i + 1}`, deck: id, text: text!, effects: effects!.split(';').map((e) => e.split(' ')) };
  });

export const CARDS: readonly Card[] = [
  ...deck('chance', 'ch', `go|Avanza a la Salida
tech|Bono de Innovación
boom|Auge Global
crisis|Tormenta Bursátil
keep jailFree|Pase VIP de Cárcel
keep rentExemption|Exención de Alquiler
keep debtForgiveness|Perdón de Deuda
to 79|Vuelo Directo a Tokio
to 69|Escala en Nueva York
to 35|Viaje a París
casino|Directo al Casino
jail|Arresto Express
step -4|Retroceso Inesperado: 4 casillas
step 6|Salto Rápido: 6 casillas
money 500|Premio de Lotería Digital
money 300|Inversión Ángel
money 200|Cashback Bancario
money 150|Bonificación de Viajero
money -150|Multa de Tránsito Aéreo
money -300|Sanción Regulatoria
money -250|Auditoría Express
perProperty 50|Mantenimiento de Emergencia: $50 por propiedad (máx. $400)
score 50|Historial Impecable
score 30|Revisión de Crédito
score -50|Alerta de Riesgo
score -30|Atraso Reportado
dividends|Ronda de Dividendos
sector residential|Subsidio de Vivienda: $100 por propiedad residencial
sector industrial|Incentivo Industrial: $100 por propiedad industrial
collect 100|Regalo de la Banca: cada jugador te da $100
pay 100|Invitación Corporativa: paga $100 a cada jugador
money 400|Día de Suerte`),
  ...deck('community', 'co', `go|Avanza a la Salida
money 400|Error Bancario a Favor
money 250|Reembolso de Impuestos
money 300|Fondo de Reserva
money 200|Dividendos Comunitarios
money 600|Herencia Digital
money 350|Venta de Patente
money 150;score 25|Premio al Buen Ciudadano
money -200|Factura Médica
money -250|Tasa de Infraestructura
money -150|Seguro Obligatorio
perBuilding 40|Reparaciones de Ciudad: $40 por edificio
money -300|Impuesto Ambiental
money -100|Recargo Administrativo
keep jailFree|Fianza Pagada
keep rentExemption|Acuerdo Vecinal
keep debtForgiveness|Rescate Financiero
jail|Directo a la Cárcel
to 5|Visita a Bogotá
to 44|Conferencia en Londres
to 59|Cumbre en Seúl
to 54|Paseo a Sídney
collect 150|Ronda de Aporte: cada jugador te da $150
pay 50|Donación Comunitaria: paga $50 a cada jugador
score 40|Score en Alza
score 60|Crédito de Confianza
score -40|Baja de Calificación
score -60|Penalización de Crédito
sector commercial|Bono Comercial: $100 por propiedad comercial
shares InfraGlobal 150|Inversión en InfraGlobal
shares BioHealth 200|Inversión en BioHealth
capital|Retorno de Capital: 10% de tu saldo`),
];

export const CARD_BY_ID: Readonly<Record<string, Card>> = Object.fromEntries(CARDS.map((c) => [c.id, c]));
