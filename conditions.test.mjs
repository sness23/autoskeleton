import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ringFor, parseCond, addCond, clearCond, clearDead, attackGroups, autoFails, ringPlan, inCircle, restoreConds, condsOf } from './conditions.mjs';

test('the worst condition picks the ring', () => {
  assert.equal(ringFor(['prone', 'stunned'], false), 'grey');
  assert.equal(ringFor(['charmed', 'prone'], false), 'purple');
  assert.equal(ringFor(['prone'], true), 'red');
  assert.equal(ringFor([], false), null);
});
test('cond words', () => {
  assert.equal(parseCond([]), null);
  assert.deepEqual(parseCond(['prone', 'A1-A5']), { off: false, cond: 'prone', who: ['A1-A5'] });
  assert.deepEqual(parseCond(['Prone', 'failed']), { off: false, cond: 'prone', who: ['failed'] });
  assert.deepEqual(parseCond(['off', 'A3']), { off: true, cond: null, who: ['A3'] });
  assert.deepEqual(parseCond(['off', 'prone']), { off: true, cond: 'prone', who: ['all'] });
  assert.deepEqual(parseCond(['off', 'prone', 'A']), { off: true, cond: 'prone', who: ['A'] });
  assert.throws(() => parseCond(['prone']), /which skeletons/);
  assert.throws(() => parseCond(['poisoned', 'A1']), /skeletons and zombies can't be poisoned/);
  assert.throws(() => parseCond(['sleepy', 'A1']), /prone/); // the error lists the conditions
});
test('adding and clearing', () => {
  let s = { conditions: {}, rings: {} };
  s = addCond(s, ['A1', 'A2'], 'prone');
  s = addCond(s, ['A1'], 'prone');
  assert.deepEqual(s.conditions, { A1: ['prone'], A2: ['prone'] });
  s = addCond(s, ['A1'], 'blinded');
  assert.deepEqual(clearCond(s, ['A1', 'A2'], 'prone').conditions, { A1: ['blinded'] });
  assert.deepEqual(clearCond(s, ['A1'], null).conditions, { A2: ['prone'] });
  assert.deepEqual(clearDead(s, ['A2']).conditions, { A1: ['prone', 'blinded'] });
});
test('who attacks how', () => {
  const s = { conditions: { A1: ['stunned', 'prone'], A2: ['prone'], A3: ['charmed'], A4: ['frightened'] }, rings: {} };
  assert.deepEqual(attackGroups(['A1', 'A2', 'A3', 'A4', 'A5'], s), { flat: ['A3', 'A5'], dis: ['A2', 'A4'], out: ['A1'] });
});
test('paralyzed, stunned and unconscious fail STR and DEX only', () => {
  const s = { conditions: { A1: ['paralyzed'], A2: ['prone'], A3: ['unconscious'] }, rings: {} };
  assert.deepEqual(autoFails(['A1', 'A2', 'A3'], s, 'dex'), ['A1', 'A3']);
  assert.deepEqual(autoFails(['A1', 'A2', 'A3'], s, 'wis'), []);
});
test('rings change only where needed, and never a hand-set one', () => {
  const s = { conditions: { A1: ['prone'], A3: ['stunned'] }, rings: { A2: 'yellow', A3: 'yellow' } };
  const army = [{ name: 'A1', dead: false }, { name: 'A2', dead: false }, { name: 'A3', dead: false },
    { name: 'A4', dead: false }, { name: 'A5', dead: true }, { name: 'A6', dead: false }, { name: 'A7', dead: false },
    { name: 'A8', dead: false }];
  s.conditions.A8 = ['prone'];
  const onMap = { A1: null, A2: 'yellow', A3: 'yellow', A4: 'green', A5: null, A6: 'red', A8: 'green' }; // A7 not on the map
  assert.deepEqual(ringPlan(army, s, onMap), [
    { name: 'A1', color: 'yellow' }, { name: 'A2', color: null }, { name: 'A3', color: 'grey' },
    { name: 'A5', color: 'red' }, { name: 'A6', color: null }, { name: 'A8', color: 'yellow' }]);
});
test('inside a circle means the center is inside', () => {
  assert.equal(inCircle({ x: 3, y: 4 }, { x: 0, y: 0, r: 5 }), true);
  assert.equal(inCircle({ x: 3, y: 4.01 }, { x: 0, y: 0, r: 5 }), false);
});
test('undo puts back the conditions a skeleton lost when it died', () => {
  let s = { conditions: { A1: ['prone'], A2: ['blinded'] }, rings: {} };
  const saved = { A1: ['prone'], A3: [] };
  s = clearDead(s, ['A1']);
  s = addCond(s, ['A3'], 'charmed');
  assert.deepEqual(restoreConds(s, saved).conditions, { A1: ['prone'], A2: ['blinded'] });
});
test('undo keeps only the conditions of the skeletons that died', () => {
  const s = { conditions: { A1: ['prone'], A2: ['blinded'] }, rings: {} };
  assert.deepEqual(condsOf(s, ['A2', 'A3']), { A2: ['blinded'], A3: [] });
});
