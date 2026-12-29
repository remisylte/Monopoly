import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, playRoll } from '../src/engine/turnManager';
import { makeRoll } from '../src/engine/diceMovement';
import { BOARD } from '../src/data/board';
import { CARDS } from '../src/data/cards';
import { PLAYER_COLORS } from '../src/ui/tokens';

const list = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `J${i + 1}` }));
const draw = (title: string) => {
  const g = createGame(list(8));
  for (const p of Object.values(g.players).slice(4)) p.isBot = true;
  g.decks.community = [CARDS.find((c) => c.text.startsWith(title))!.id];
  g.players.p0!.position = BOARD.find((s) => s.type === 'community')!.position - 3;
  const r = playRoll(g, () => 0.5, makeRoll(1, 2));
  assert.ok(r.ok);
  return Object.values(r.value.players).map((p) => p.digitalBalance);
};

test('8 jugadores: partida válida, 9 no, y 8 colores distintos', () => {
  assert.equal(createGame(list(8)).turnOrder.length, 8);
  assert.throws(() => createGame(list(9)));
  assert.equal(new Set(PLAYER_COLORS).size, 8);
});

test('Ronda de Aporte e Impuesto al Patrimonio incluyen a los 8', () => {
  assert.deepEqual(draw('Ronda de Aporte'), [6050, ...Array(7).fill(4850)]);
  assert.deepEqual(draw('Impuesto al Patrimonio'), Array(8).fill(4000));
});
