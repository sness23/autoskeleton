import test from 'node:test';
import assert from 'node:assert/strict';
import { newVolley, addRoll, summarize, toHitRows, SKELETON } from './volley.mjs';

const hit = (nat, constant = 1) => ({ type: 'to hit', total: nat + constant, constant });
const dmg = (die, constant = 6) => ({ type: 'damage', total: die + constant, constant });
const run = rolls => rolls.reduce(addRoll, newVolley());

const at = ac => ({ ...SKELETON, ac });

test('uses the skeleton +5, not the sheet bonus; nat 20 always hits, nat 1 never does', () => {
  const v = run([hit(10), hit(9), hit(20), hit(1)]);
  assert.equal(summarize(v, at(15)).hits, 2);
  assert.equal(summarize(v, at(30)).hits, 1);
  assert.equal(summarize(v, at(2)).hits, 3);
});
test('to-hit after damage starts a new volley', () => {
  const v = run([hit(15), dmg(3), hit(10), hit(11)]);
  assert.equal(v.attacks.length, 2);
  assert.equal(v.damage.length, 0);
});
test('splits damage; a crit adds dice only; surplus is ignored', () => {
  const s = summarize(run([hit(20), hit(18), dmg(1), dmg(2), dmg(4), dmg(6)]), at(15));
  assert.equal(s.needed, 3);
  assert.equal(s.piercing, (1 + 3) + (2 + 3) + 4);
  assert.equal(s.necrotic, 10);
  assert.equal(s.total, 23);
  assert.equal(s.ignored, 1);
});
test('table is sorted high to low with running damage rolls', () => {
  const v = run([hit(5), hit(20), hit(17), hit(5), hit(1), hit(12)]);
  assert.deepEqual(toHitRows(v, 5), [
    { label: 'CRIT', count: 1, damageRolls: 2 },
    { label: '22', count: 1, damageRolls: 3 },
    { label: '17', count: 1, damageRolls: 4 },
    { label: '10', count: 2, damageRolls: 6 },
    { label: 'nat 1', count: 1, damageRolls: null },
  ]);
});
test('the running sum matches the damage rolls needed at that AC', () => {
  const v = run([20, 20, 18, 15, 15, 9, 3, 1].map(n => hit(n)));
  for (const r of toHitRows(v, 5).filter(r => /^\d+$/.test(r.label)))
    assert.equal(summarize(v, at(Number(r.label))).needed, r.damageRolls);
});
