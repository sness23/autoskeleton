import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { isBuildName, parseBuild, preparedNames, planBuild, matchBuild, swapBuild } from './builds.mjs';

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
test('extra words are refused, so build trap save cannot swap by mistake', () => {
  assert.deepEqual(parseBuild(['Trap']), { saving: false, name: 'trap' });
  assert.deepEqual(parseBuild(['save', 'trap']), { saving: true, name: 'trap' });
  assert.deepEqual(parseBuild([]), { saving: false, name: undefined });
  assert.throws(() => parseBuild(['trap', 'save']), /to save.*build save trap/);
  assert.throws(() => parseBuild(['save']), /build save trap/);
  assert.throws(() => parseBuild(['save', 'trap', 'now']), /too many words/);
});

// Stands in for D&D Beyond: failSend is the number of changes that get through, failReads how many reads fail first.
function fakeSite({ failSend = Infinity, failReads = 0 } = {}) {
  const saved = [spell('Shield', true), spell('Web', true), spell('Dawn'), spell('Fly')];
  let sent = 0, reads = 0;
  return { saved, count: () => reads, wait: async () => {},
    send: async (s, prepared) => { if (sent++ >= failSend) throw new Error('tab closed'); saved.find(x => x.name === s.name).prepared = prepared; },
    read: async () => { if (reads++ < failReads) throw new Error('D&D Beyond said 429'); return { book: structuredClone(saved), limit: 15 }; } };
}
const swap = site => swapBuild(['Dawn', 'Fly'], planBuild(['Dawn', 'Fly'], site.saved, 15), site);

test('a swap ends with exactly the build', async () => {
  const site = fakeSite();
  assert.deepEqual(preparedNames(await swap(site)), ['Dawn', 'Fly']);
  assert.equal(site.count(), 1);
});
test('one failed read does not spoil a swap that worked', async () =>
  assert.deepEqual(preparedNames(await swap(fakeSite({ failReads: 1 }))), ['Dawn', 'Fly']));
test('a swap that stops partway says which spells did not change', async () =>
  assert.rejects(swap(fakeSite({ failSend: 1 })), /tab closed.*Still prepared: Web\. Not prepared: Dawn, Fly\..*again/));
test('when nothing can be read back, it warns the sheet may be half changed', async () => {
  const site = fakeSite({ failSend: 1, failReads: Infinity });
  await assert.rejects(swap(site), /tab closed.*half changed.*again/);
  assert.equal(site.count(), 3);
});
