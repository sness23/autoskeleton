import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const roster = JSON.parse(readFileSync(new URL('./roster.json', import.meta.url)));
const labels = (squads, n) => squads.flatMap(q => Array.from({ length: n }, (_, i) => q + (i + 1)));

test('the roster has 70', () => {
  assert.deepEqual(roster.filter(r => r.kind === 'skeleton').map(r => r.label), labels(['A', 'B', 'C', 'D', 'E', 'F'], 10));
  assert.deepEqual(roster.filter(r => r.kind === 'zombie').map(r => r.label), labels(['Z'], 10));
  assert.equal(roster.length, 70);
});

test('labels and names are unique', () => {
  assert.equal(new Set(roster.map(r => r.label)).size, roster.length);
  assert.equal(new Set(roster.map(r => r.name)).size, roster.length);
});

test('Glasstaff leads the zombies', () => {
  assert.equal(roster.find(r => r.label === 'Z1').name, 'Glasstaff');
});

test('names are safe on the sheet and map', () => {
  for (const r of roster) {
    assert.match(r.name, /^[A-Z][A-Za-z' -]*$/, r.label);
    assert.ok(`${r.label} ${r.name}`.length <= 32, r.label);
    assert.ok(r.was?.trim(), r.label);
  }
});
