import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bloodied, hitDiceToRoll, heals, vitalityTarget } from './healing.mjs';

test('Bloodied is half or less, above 0', () => {
  assert.equal(bloodied({ hp: 31, max: 62 }), true);
  assert.equal(bloodied({ hp: 32, max: 62 }), false);
  assert.equal(bloodied({ hp: 0, max: 62 }), false);
});
test('up to 2 Hit Dice', () => {
  assert.equal(hitDiceToRoll(10, 0), 2);
  assert.equal(hitDiceToRoll(10, 9), 1);
  assert.equal(hitDiceToRoll(10, 10), 0);
});
test('healing stops at max', () => {
  assert.equal(heals(55, 62, 10), 62);
  assert.equal(heals(20, 62, 10), 30);
});
test('Undead Vitality picks the most hurt within 60 feet', () => {
  const sk = (name, hp) => ({ name, hp, max: 23 });
  const me = { x: 0, y: 0 }, sq = 1;
  const spots = { A1: { x: 1, y: 0 }, A2: { x: 12, y: 12 }, A3: { x: 13, y: 0 }, A4: { x: 2, y: 2 }, A5: { x: 3, y: 0 } };
  // A2 is 12 squares away diagonally (60 feet); A3 is 65 feet; A5 is dead; A6 is not on the map.
  assert.equal(vitalityTarget([sk('A1', 20), sk('A2', 10), sk('A3', 1), sk('A4', 10), sk('A5', 0), sk('A6', 2)], me, spots, sq), 'A2');
  assert.equal(vitalityTarget([sk('A1', 23)], me, spots, sq), null);
});
