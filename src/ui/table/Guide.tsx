import { useState } from 'react';
import { createPortal } from 'react-dom';
import { RULES } from '../../types/game';

const SECTIONS: Array<[string, string]> = [
  ['Cómo se gana', `Quedando como único sin bancarrota, o con el mayor patrimonio si se vota terminar. Una ronda se completa cuando todos los que siguen en juego han pasado por Salida. Al acabar la ronda ${RULES.MAX_ROUNDS} votan las personas (hace falta más de la mitad); si no, se vuelve a votar cada ${RULES.REVOTE_EVERY} rondas. Empiezas con $${RULES.STARTING_BALANCE}.`],
  ['Tu turno', `Una tirada de 2d12. Dobles: repites; al tercero vas a la cárcel. Pasar por Salida da $${RULES.GO_SALARY} y dividendos.`],
  ['Construir', 'Necesitas todas las ciudades del país sin hipotecas: 4 casas, 2 hoteles y Penthouse (cuesta 3×). Se vende al 50%.'],
  ['Préstamos y score', `Debes devolver en ${RULES.LOAN_TERM_LAPS} vueltas. Pagar a tiempo sube tu score; incumplir lo baja. Con menos de ${RULES.CREDIT.BLOCK_BELOW} no hay crédito.`],
  ['Transportes', '16 en total (trenes, buses, aeropuertos y puertos), a $300 cada uno. Renta de $75 por cada uno que tengas sin hipotecar: 1 = $75, 8 = $600, 16 = $1,200. No admiten construcciones.'],
  ['Tregua por racha', 'Si pagas renta 2 turnos seguidos, o en un Penthouse rival, tu siguiente renta cuesta la mitad. Vence si no la usas en tu próximo turno.'],
  ['Perdón de deuda', 'La carta resta hasta $3,000 de tus deudas con el banco (cobros pendientes y préstamos). No sirve para rentas y lo que sobre se pierde.'],
  ['Todo o Nada', 'Con $1,500 o más de deuda con el banco: en el Casino cobras x3 si ganas, y en la Bolsa tus caídas pesan la mitad y tus subidas suman 5 puntos.'],
  ['Bolsa', `El precio sube o baja cada ronda y tu inversión con él: al retirar ganas o pierdes. Máximo $${RULES.MAX_INVESTMENT} por empresa. Cada inversión se vende sola a las ${RULES.INVESTMENT_ROUNDS} rondas. Los dividendos son un ${RULES.DIVIDEND_RATE * 100}% fijo. TechCorp arriesga más; InfraGlobal menos.`],
  ['Casino', 'Disponible en tu turno, de $100 a $2,500. Caer en la casilla suma 10% y cada $1,000 de deuda 5% (máx. 20%). Puedes apostar aunque tengas deudas o pagos pendientes. Hasta $899 pagas 1.5× (55%), hasta $1,699 2× (45%) y más, 3× (30%).'],
  ['Cartas y tratos', 'Las cartas que guardas se usan cuando las necesites y se pueden negociar. No se permiten regalos.'],
];

export function Guide() {
  const [open, setOpen] = useState(false);
  return <>
    <button aria-label="Guía del juego" onClick={() => setOpen(true)}>?</button>
    {open && createPortal(
      <div className="guide" role="dialog"><div>
        <button className="close" onClick={() => setOpen(false)}>✕</button>
        {SECTIONS.map(([title, text]) => <section key={title}><h2>{title}</h2><p>{text}</p></section>)}
      </div></div>, document.body)}
  </>;
}
