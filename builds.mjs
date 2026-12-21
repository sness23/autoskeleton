// Spell builds: named sets of prepared spells, kept in builds.json as { name: [spell names] }.
// A book is [{ name, level, prepared, always, ... }]. Cantrips and always-prepared spells are never changed.
export const isBuildName = name => /^[a-z][a-z0-9]{2,}$/.test(name ?? '') && name !== 'save';

const key = name => name.toLowerCase().replaceAll('’', "'");
const canPrepare = s => s.level > 0 && !s.always;

export const preparedNames = book => book.filter(s => s.prepared && canPrepare(s)).map(s => s.name).sort();

// What to turn off and on to get exactly this build.
export function planBuild(names, book, limit) {
  const inBook = new Map(book.map(s => [key(s.name), s]));
  const missing = names.filter(n => !inBook.has(key(n)));
  if (missing.length) throw new Error(`not in your spellbook: ${missing.join(', ')}`);
  const wanted = new Set(names.map(n => inBook.get(key(n))));
  const cantrips = [...wanted].filter(s => s.level === 0);
  if (cantrips.length) throw new Error(`a build can't change a cantrip: ${cantrips.map(s => s.name).join(', ')}`);
  const count = [...wanted].filter(canPrepare).length;
  if (count > limit) throw new Error(`that build has ${count} spells, and you can prepare only ${limit}`);
  const changing = book.filter(s => canPrepare(s) && s.prepared !== wanted.has(s));
  return { off: changing.filter(s => s.prepared), on: changing.filter(s => !s.prepared) };
}

// The name of the saved build that is prepared now, or null.
export function matchBuild(builds, book) {
  const always = new Set(book.filter(s => s.always).map(s => key(s.name)));
  const list = names => [...new Set(names.map(key))].filter(n => !always.has(n)).sort().join('|');
  const now = list(preparedNames(book));
  return Object.keys(builds).find(name => list(builds[name]) === now) ?? null;
}
