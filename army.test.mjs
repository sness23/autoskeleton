import test from 'node:test';
import assert from 'node:assert/strict';
import { pick, hurt, heal, hp, alive, grid, isLabel, formation, guardSpots, parseMove, rollSaves, splitSaves, splitDamage, skeletonDamage, labelOf, kindOf, KINDS, SAVES, damageFor, fortitudeDC, applyFortitude, sortArmy } from './army.mjs';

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
  assert.deepEqual(splitDamage(['A1-A5', '14']), { words: ['A1-A5'], amount: '14', type: null, crit: false });
  assert.deepEqual(splitDamage(['failed', '28', 'bludgeoning']), { words: ['failed'], amount: '28', type: 'bludgeoning', crit: false });
  assert.deepEqual(splitDamage(['A', '9', 'BLU']), { words: ['A'], amount: '9', type: 'bludgeoning', crit: false });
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

test('labelOf accepts a bare label', () => {
  assert.equal(labelOf('A1'), 'A1');
  assert.equal(labelOf('AA12'), 'AA12');
});

test('labelOf takes the first word', () => {
  assert.equal(labelOf('A1 Nosk'), 'A1');
  assert.equal(labelOf('Z1 Glasstaff'), 'Z1');
  assert.equal(labelOf('Skeleton'), null);
  assert.equal(labelOf(''), null);
  assert.equal(labelOf(null), null);
});

test('pick and sortArmy work on named extras', () => {
  const army = ['B1 Tam', 'A2 Snig', 'A1 Nosk'].map(name => ({ id: name, name, max: 23, removed: 0, temp: 0 }));
  assert.deepEqual(sortArmy(army).map(s => s.name), ['A1 Nosk', 'A2 Snig', 'B1 Tam']);
  assert.deepEqual(pick(army, ['A1-A2']).map(s => s.name), ['A1 Nosk', 'A2 Snig']);
  assert.deepEqual(pick(army, ['A']).map(s => s.name), ['A1 Nosk', 'A2 Snig']);
});

test('kindOf reads the creature type', () => {
  assert.equal(kindOf('Skeleton'), 'skeleton');
  assert.equal(kindOf('Zombie'), 'zombie');
  assert.equal(kindOf('Ogre Zombie'), 'zombie');
  assert.equal(kindOf('Wolf'), null);
});

test('zombie saves', () => {
  assert.deepEqual(KINDS.zombie.saves, { str: 1, dex: -2, con: 3, int: -4, wis: 0, cha: -3 });
  assert.equal(SAVES, KINDS.skeleton.saves);
});

test('damageFor doubles bludgeoning only for skeletons', () => {
  assert.equal(damageFor('skeleton', 14, 'bludgeoning'), 28);
  assert.equal(damageFor('zombie', 14, 'bludgeoning'), 14);
  assert.equal(damageFor('zombie', 14, 'poison'), 0);
  assert.equal(damageFor('skeleton', 14, 'poison'), 0);
  assert.equal(damageFor('skeleton', 9, 'fire'), 9);
  assert.equal(damageFor('zombie', 9, null), 9);
});

test('splitDamage reads crit', () => {
  assert.deepEqual(splitDamage(['Z1', '14', 'crit']), { words: ['Z1'], amount: '14', type: null, crit: true });
  assert.deepEqual(splitDamage(['Z1', '14', 'fire', 'crit']), { words: ['Z1'], amount: '14', type: 'fire', crit: true });
  assert.equal(splitDamage(['A1', '14']).crit, false);
});

const zo = (removed = 0, temp = 0) => ({ id: 'Z1', name: 'Z1', kind: 'zombie', max: 25, removed, temp });

test('fortitudeDC', () => {
  const before = zo(), after = hurt(before, 30);
  assert.equal(fortitudeDC(before, after, 30, 'slashing', false), 35);
  assert.equal(fortitudeDC(before, after, 30, 'radiant', false), null);
  assert.equal(fortitudeDC(before, after, 30, 'slashing', true), null);
  const bone = { ...before, kind: 'skeleton' };
  assert.equal(fortitudeDC(bone, hurt(bone, 30), 30, 'slashing', false), null);
  assert.equal(fortitudeDC(before, hurt(before, 5), 5, null, false), null);
  const down = zo(25);
  assert.equal(fortitudeDC(down, hurt(down, 5), 5, null, false), null);
  const temp = zo(15, 5);
  assert.equal(fortitudeDC(temp, hurt(temp, 16), 16, null, false), 21);
});

test('applyFortitude', () => {
  const s = zo(25);
  const up = applyFortitude(s, 17, 19);
  assert.equal(up.total, 20); assert.equal(up.saved, true); assert.equal(hp(up.s), 1);
  const gone = applyFortitude(s, 15, 19);
  assert.equal(gone.total, 18); assert.equal(gone.saved, false); assert.equal(hp(gone.s), 0);
});

test('rollSaves takes a bonus per creature', () => {
  const two = [{ name: 'A1', kind: 'skeleton' }, { name: 'Z1', kind: 'zombie' }];
  assert.deepEqual(rollSaves(two, [10, 10], s => KINDS[s.kind].saves.dex).map(r => r.total), [13, 8]);
});
