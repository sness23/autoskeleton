// Spell builds: named sets of prepared spells, kept in builds.json as { name: [spell names] }.
// A book is [{ name, level, prepared, always, ... }]. Cantrips and always-prepared spells are never changed.
export const isBuildName = name => /^[a-z][a-z0-9]{2,}$/.test(name ?? '') && name !== 'save';

export function parseBuild(words) {
  const [first, second, ...more] = words.map(w => w.toLowerCase());
  if (first !== 'save') {
    if (second === 'save') throw new Error(`to save what's prepared now, type: build save ${first}`);
    if (second) throw new Error('too many words; like: build trap');
    return { saving: false, name: first };
  }
  if (more.length) throw new Error('too many words; like: build save trap');
  if (!isBuildName(second)) throw new Error('give it a name of 3 or more letters, like: build save trap');
  return { saving: true, name: second };
}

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

export const listSpells = spells => spells.map(s => s.name).join(', ');

// Sends a plan's changes, then reads until D&D Beyond has saved them all. Returns the new book.
// If anything goes wrong it says which spells didn't change. Running it again is safe: only differences are sent.
export async function swapBuild(names, plan, { send, read, wait }) {
  let left = null, book, stopped = '', failedReads = 0;
  try {
    for (const s of plan.off) await send(s, false);
    for (const s of plan.on) await send(s, true);
  } catch (e) { stopped = e.message; }
  for (let i = 0; i < (stopped ? 3 : 10) && failedReads < 3; i++) {
    await wait();
    try {
      const now = await read();
      left = planBuild(names, now.book, now.limit);
      book = now.book;
    } catch (e) { failedReads++; stopped ||= e.message; continue; }
    if (!left.off.length && !left.on.length) return book;
  }
  const again = 'Reload the sheet and type the same build again';
  const why = stopped ? ` (${stopped})` : '';
  if (!left) throw new Error(`lost touch with D&D Beyond${why}, so your spells may be half changed. ${again}`);
  throw new Error(`not everything changed${why}.${left.off.length ? ` Still prepared: ${listSpells(left.off)}.` : ''}${left.on.length ? ` Not prepared: ${listSpells(left.on)}.` : ''} ${again}`);
}
