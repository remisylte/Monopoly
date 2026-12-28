import test from 'node:test';
import assert from 'node:assert/strict';
import { walkPath } from '../src/ui/table/path';

test('recorrido de la ficha', () => {
  assert.deepEqual(walkPath(93, 3, 1, false), [94, 0, 1]); // cruza Salida
  assert.deepEqual(walkPath(1, 2, 9, false), [2, 3, 9]); // una carta la mueve
  assert.deepEqual(walkPath(69, 3, 24, true), [70, 71, 72, 24]); // Ir a la cárcel
  assert.deepEqual(walkPath(30, 4, 24, true), [24]); // tercer doble
  assert.deepEqual(walkPath(24, 3, 24, true), []); // sigue preso
});
