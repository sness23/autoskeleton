import test from 'node:test';
import assert from 'node:assert/strict';
import { pick, hurt, heal, hp, alive, grid, isLabel, formation, guardSpots, parseMove, rollSaves, splitSaves, splitDamage, skeletonDamage } from './army.mjs';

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
test('saves: one die each in order, and meeting the DC passes', () => {
  const rolls = rollSaves([{ name: 'A1' }, { name: 'A2' }, { name: 'A3' }], [12, 11, 20], 3);
  assert.deepEqual(rolls.map(r => r.total), [15, 14, 23]);
  const { passed, failed } = splitSaves(rolls, 15);
  assert.deepEqual([passed.map(r => r.name), failed.map(r => r.name)], [['A1', 'A3'], ['A2']]);
});
test('saves: advantage and disadvantage use two dice each', () => {
  const two = [{ name: 'A1' }, { name: 'A2' }], dice = [3, 17, 9, 8];
  assert.deepEqual(rollSaves(two, dice, -1, 'adv').map(r => r.total), [16, 8]);
  assert.deepEqual(rollSaves(two, dice, -1, 'dis').map(r => r.total), [2, 7]);
  assert.throws(() => rollSaves(two, [1, 2, 3], 0, 'adv'), /expected 4 dice/);
});
test('move: directions add up, and a number is optional', () => {
  assert.deepEqual(parseMove(['A1-A5', 'left', '2', 'down', '1']), { who: ['A1-A5'], right: -2, up: -1 });
  assert.deepEqual(parseMove(['E', 'C2', 'North']), { who: ['E', 'C2'], right: 0, up: 1 });
  assert.throws(() => parseMove(['up', '3']), /say who/);
  assert.throws(() => parseMove(['A1', '3', 'up']) && parseMove(['A1', 'up', '3', 'x']), /say who/);
  assert.throws(() => parseMove(['A1', 'up', '1', 'down', '1']), /where they are/);
});
test('guard: full rings around the center, using every spot once', () => {
  const block = Array.from({ length: 48 }, (_, i) => ({ x: 10 + i % 6, y: Math.floor(i / 6) }));
  const spots = guardSpots({ x: 0.3, y: 0.2 }, block, [], 1);
  assert.equal(new Set(spots.map(p => `${p.x},${p.y}`)).size, 48);
  assert.ok(spots.every(p => Math.max(Math.abs(p.x), Math.abs(p.y)) <= 3 && (p.x || p.y)));
});
test('guard: skips taken squares and leaves those already in place', () => {
  const four = [{ x: 1, y: 0 }, { x: 5, y: 5 }, { x: 5, y: 6 }, { x: 5, y: 7 }];
  const spots = guardSpots({ x: 0, y: 0 }, four, [{ x: 0, y: 1.2 }], 1);
  assert.deepEqual(spots[0], { x: 1, y: 0 });
  assert.ok(!spots.some(p => p.x === 0 && p.y === 1));
});

test('reads an optional damage type after the amount', () => {
  assert.deepEqual(splitDamage(['A1-A5', '14']), { words: ['A1-A5'], amount: '14', type: null });
  assert.deepEqual(splitDamage(['failed', '28', 'bludgeoning']), { words: ['failed'], amount: '28', type: 'bludgeoning' });
  assert.deepEqual(splitDamage(['A', '9', 'BLU']), { words: ['A'], amount: '9', type: 'bludgeoning' });
  assert.throws(() => splitDamage(['A1', '14', 'bludgening']), /not a damage type: bludgening/);
  assert.throws(() => splitDamage(['A1', '14', 'p']), /not a damage type: p/);
  assert.throws(() => splitDamage(['A1', '14', 'po']), /not a damage type: po/);
  assert.equal(splitDamage(['A1', '14', 'poi']).type, 'poison');
});

test('skeletons take double bludgeoning and no poison', () => {
  assert.deepEqual(skeletonDamage(14, 'bludgeoning'), { amount: 28, note: 'bludgeoning: skeletons take double, 28 each' });
  assert.deepEqual(skeletonDamage(14, 'poison'), { amount: 0, note: 'poison: skeletons are immune, nothing changed' });
  assert.deepEqual(skeletonDamage(14, 'fire'), { amount: 14, note: '' });
  assert.deepEqual(skeletonDamage(14, null), { amount: 14, note: '' });
});

test('asks for the amount when it is missing', () => {
  assert.throws(() => splitDamage(['A1']), /say how much, like: hurt A1 14/);
  assert.throws(() => splitDamage(['A1', 'fire']), /say how much, like: hurt A1 14/);
  assert.throws(() => splitDamage([]), /say how much, like: hurt A1 14/);
});

test('bld is short for bludgeoning', () => {
  assert.equal(splitDamage(['A1-A5', '14', 'bld']).type, 'bludgeoning');
  assert.equal(splitDamage(['A1-A5', '14', 'BLD']).type, 'bludgeoning');
});
