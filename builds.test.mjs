import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { isBuildName, preparedNames, planBuild, matchBuild } from './builds.mjs';

const spell = (name, prepared = false, more = {}) => ({ name, level: 1, prepared, always: false, ...more });
const book = [spell('Shield', true), spell('Web', true), spell('Dawn'), spell('Syluné’s Viper'),
  spell('Blight', true, { always: true }), spell('Fire Bolt', true, { level: 0 })];
const names = plan => ({ off: plan.off.map(s => s.name), on: plan.on.map(s => s.name) });

test('only the differences change', () =>
  assert.deepEqual(names(planBuild(['Shield', 'Dawn'], book, 15)), { off: ['Web'], on: ['Dawn'] }));
test('the build already prepared changes nothing', () =>
  assert.deepEqual(planBuild(['Web', 'Shield'], book, 15), { off: [], on: [] }));
test('a straight apostrophe finds the sheet\'s curly one', () =>
  assert.deepEqual(names(planBuild(['Shield', 'Web', "Syluné's Viper"], book, 15)).on, ['Syluné’s Viper']));
test('always-prepared spells and repeats do not count', () =>
  assert.deepEqual(names(planBuild(['Shield', 'Shield', 'Blight', 'Dawn'], book, 2)), { off: ['Web'], on: ['Dawn'] }));
test('bad builds are refused by name', () => {
  assert.throws(() => planBuild(['Shield', 'Wish'], book, 15), /not in your spellbook: Wish/);
  assert.throws(() => planBuild(['Shield', 'Web', 'Dawn'], book, 2), /3 spells.*only 2/);
  assert.throws(() => planBuild(['Fire Bolt'], book, 15), /cantrip.*Fire Bolt/);
});
test('preparedNames and matchBuild leave out cantrips and always-prepared spells', () => {
  assert.deepEqual(preparedNames(book), ['Shield', 'Web']);
  assert.equal(matchBuild({ a: ['Dawn'], b: ['Web', 'Shield'] }, book), 'b');
  assert.equal(matchBuild({ a: ['Dawn'] }, book), null);
});
test('build names', () => {
  assert.deepEqual(['army', 'save', 'ab', undefined].map(isBuildName), [true, false, false, false]);
});
test('each shipped build has 15 different spells, the shared four among them', () => {
  const builds = JSON.parse(fs.readFileSync(new URL('./builds.json', import.meta.url), 'utf8'));
  for (const name of ['army', 'poison', 'trap', 'bigby', 'healer', 'blast']) {
    assert.equal(new Set(builds[name]).size, 15, name);
    for (const s of ['Mage Armor', 'Shield', 'Misty Step', 'Counterspell']) assert.ok(builds[name].includes(s), `${name}: ${s}`);
  }
});
