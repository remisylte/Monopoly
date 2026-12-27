import test from 'node:test';
import assert from 'node:assert/strict';
import { walkPath } from '../src/ui/table/path';

test('recorrido de la ficha', () => {
  assert.deepEqual(walkPath(81, 3, 1, false), [82, 0, 1]); // cruza Salida
  assert.deepEqual(walkPath(1, 2, 9, false), [2, 3, 9]); // una carta la mueve
  assert.deepEqual(walkPath(57, 3, 20, true), [58, 59, 60, 20]); // Ir a la cárcel
  assert.deepEqual(walkPath(30, 4, 20, true), [20]); // tercer doble
  assert.deepEqual(walkPath(20, 3, 20, true), []); // sigue preso
});
