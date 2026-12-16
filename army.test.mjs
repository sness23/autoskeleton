import test from 'node:test';
import assert from 'node:assert/strict';
import { pick, hurt, heal, hp, alive, grid, isLabel, formation } from './army.mjs';

const sk = (name, removed = 0, temp = 0) => ({ id: name, name, max: 23, removed, temp });
const army = ['B2', 'A10', 'A1', 'A2', 'A3', 'B1'].map(n => sk(n));
const names = (...words) => pick(army, words).map(s => s.name).join(' ');

test('picks singles, ranges, squads and all, in order and without repeats', () => {
  assert.equal(names('a2'), 'A2');
  assert.equal(names('A1-A3'), 'A1 A2 A3');
  assert.equal(names('A1-3', 'A2,B1'), 'A1 A2 A3 B1');
  assert.equal(names('A3-B1'), 'A3 A10 B1');
  assert.equal(names('B'), 'B1 B2');
  assert.equal(names('all'), 'A1 A2 A3 A10 B1 B2');
});
test('rejects labels that do not exist, so a typo changes nothing', () => {
  for (const bad of ['A4', 'C', 'A1-A9', 'A3-A1', 'A1-', '']) assert.throws(() => pick(army, [bad]), undefined, bad);
});
test('damage uses temporary HP first and stops at 0', () => {
  assert.equal(hp(hurt(sk('A1'), 9)), 14);
  assert.deepEqual(hurt(sk('A1', 0, 10), 14), sk('A1', 4, 0));
  assert.equal(hp(hurt(sk('A1'), 99)), 0);
});
test('healing stops at max', () => {
  assert.equal(hp(heal(sk('A1', 10), 4)), 17);
  assert.equal(hp(heal(sk('A1', 3), 50)), 23);
});
test('counts the living and draws the grid', () => {
  const a = [sk('A1'), sk('A2', 23), sk('B2', 9)];
  assert.equal(alive(a).length, 2);
  assert.equal(grid(a), '        1   2\n    A  23   x\n    B      14');
});
test('only labelled Extras count, not the familiar', () => {
  assert.deepEqual(['A1', 'AB12', null, 'Skeleton', 'a1'].map(isLabel), [true, true, false, false, false]);
});
test('formation fills rows to the right and down from the first skeleton', () => {
  assert.deepEqual(formation({ x: 1, y: 1 }, 5, 2, 0.5), [{ x: 1, y: 1 }, { x: 1.5, y: 1 }, { x: 1, y: 0.5 }, { x: 1.5, y: 0.5 }, { x: 1, y: 0 }]);
});
