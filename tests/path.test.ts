import test from 'node:test';
import assert from 'node:assert/strict';
import { walkPath } from '../src/ui/table/path';

test('recorrido de la ficha', () => {
  assert.deepEqual(walkPath(127, 3, 1, false), [128, 0, 1]); // cruza Salida
  assert.deepEqual(walkPath(1, 2, 9, false), [2, 3, 9]); // una carta la mueve
  assert.deepEqual(walkPath(93, 3, 32, true), [94, 95, 96, 32]); // Ir a la cárcel
  assert.deepEqual(walkPath(30, 4, 32, true), [32]); // tercer doble
  assert.deepEqual(walkPath(32, 3, 32, true), []); // sigue preso
});
