import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AC_SPELLS, isOn, setSpell } from './spells.mjs';

const { mage, shield } = AC_SPELLS, none = { value: null, notes: null };

test('Mage Armor and Shield stack, and come off in any order', () => {
  const both = setSpell(setSpell(none, mage, true), shield, true);
  assert.deepEqual(both, { value: 8, notes: 'Mage Armor + Shield' });
  assert.deepEqual(setSpell(both, shield, false), { value: 3, notes: 'Mage Armor' });
  assert.deepEqual(setSpell(setSpell(both, mage, false), shield, false), none);
});
test('turning a spell on or off twice changes nothing', () => {
  const on = setSpell(none, shield, true);
  assert.deepEqual(setSpell(on, shield, true), on);
  assert.deepEqual(setSpell(none, shield, false), none);
});
test('a bonus added by hand is kept', () => {
  const own = { value: 1, notes: 'Cloak' };
  assert.deepEqual(setSpell(setSpell(own, mage, true), mage, false), own);
  assert.equal(isOn({ value: 3, notes: 'mage armor' }, mage), true);
});
