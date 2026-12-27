// Undead HP bookkeeping, no I/O. One is {id, name: 'A1', max, removed, temp}, plus kind ('skeleton' or 'zombie')
// and full (the name on the sheet, like 'A1 Nosk') when it comes from the sheet.

// The label is the first word of the name: 'A1 Nosk' and 'A1' are both A1.
export const labelOf = name => { const w = String(name ?? '').split(' ')[0]; return /^[A-Z]+\d+$/.test(w) ? w : null; };
const split = name => { const m = /^([A-Z]+)(\d+)$/.exec(labelOf(name) ?? ''); return m && { squad: m[1], num: Number(m[2]) }; };
export const isLabel = name => labelOf(name) !== null;
export const kindOf = definition => /zombie/i.test(definition ?? '') ? 'zombie' : /skeleton/i.test(definition ?? '') ? 'skeleton' : null;
export const hp = s => Math.max(0, s.max - s.removed);
export const alive = army => army.filter(s => hp(s) > 0);

// A1..A10, then B1..; AA comes after Z.
export const sortArmy = army => [...army].sort((a, b) => {
  const x = split(a.name), y = split(b.name);
  return x.squad.length - y.squad.length || x.squad.localeCompare(y.squad) || x.num - y.num;
});

// Words like "A1", "A1-A5", "A1-5", "A8-B3", "A" (whole squad) or "all", with spaces or commas between.
export function pick(army, words) {
  const sorted = sortArmy(army);
  const at = label => {
    const i = sorted.findIndex(s => labelOf(s.name) === label);
    if (i < 0) throw new Error(`no skeleton called ${label}`);
    return i;
  };
  const chosen = new Set();
  for (const word of words.join(',').toUpperCase().split(',').filter(Boolean)) {
    const range = /^([A-Z]+)(\d+)-([A-Z]*)(\d+)$/.exec(word);
    let found;
    if (word === 'ALL') found = sorted;
    else if (range) {
      const from = at(range[1] + range[2]), to = at((range[3] || range[1]) + range[4]);
      if (to < from) throw new Error(`${word} is backwards`);
      found = sorted.slice(from, to + 1);
    } else if (/^[A-Z]+$/.test(word)) {
      found = sorted.filter(s => split(s.name).squad === word);
      if (!found.length) throw new Error(`no squad called ${word}`);
    } else found = [sorted[at(word)]];
    found.forEach(s => chosen.add(s));
  }
  if (!chosen.size) throw new Error('say which skeletons, like: A1 or A1-A5');
  return sortArmy([...chosen]);
}

// Temporary HP goes first.
export function hurt(s, amount) {
  const soaked = Math.min(s.temp, amount);
  return { ...s, temp: s.temp - soaked, removed: Math.min(s.max, s.removed + amount - soaked) };
}
export const heal = (s, amount) => ({ ...s, removed: Math.max(0, s.removed - amount) });

export const DAMAGE_TYPES = ['acid', 'bludgeoning', 'cold', 'fire', 'force', 'lightning', 'necrotic',
  'piercing', 'poison', 'psychic', 'radiant', 'slashing', 'thunder'];

const DAMAGE_SHORT = { bld: 'bludgeoning' };

// The full name, from the name, a short form like bld, or a start of it that fits only one type (3 letters at least).
export function damageType(word) {
  const w = word.toLowerCase();
  if (DAMAGE_TYPES.includes(w)) return w;
  if (DAMAGE_SHORT[w]) return DAMAGE_SHORT[w];
  const found = w.length >= 3 ? DAMAGE_TYPES.filter(t => t.startsWith(w)) : [];
  return found.length === 1 ? found[0] : null;
}

// "A1-A5 14", "A1-A5 14 bludgeoning", "Z1 14 crit": the targets, the amount, the type if one was given,
// and whether the damage came from a critical hit.
export function splitDamage(words) {
  const crit = words.length > 1 && words.at(-1)?.toLowerCase() === 'crit';
  if (crit) words = words.slice(0, -1);
  const number = w => /^-?\d+$/.test(w ?? '');
  const last = words.at(-1);
  if (number(last)) return { words: words.slice(0, -1), amount: last, type: null, crit };
  if (!number(words.at(-2))) throw new Error('say how much, like: hurt A1 14 (or hurt A1 14 bludgeoning)');
  const type = damageType(last);
  if (!type) throw new Error(`not a damage type: ${last}`);
  return { words: words.slice(0, -2), amount: words.at(-2), type, crit };
}

// Both are immune to poison; only skeletons take double bludgeoning.
export const damageFor = (kind, amount, type) => type === 'poison' ? 0 : type === 'bludgeoning' && kind === 'skeleton' ? amount * 2 : amount;

// Undead Fortitude: a zombie that this damage dropped to 0 saves against 5 + the damage taken,
// unless the damage was radiant or a critical hit.
export function fortitudeDC(before, after, taken, type, crit) {
  if (!KINDS[before.kind]?.fortitude || hp(before) === 0 || hp(after) > 0 || type === 'radiant' || crit) return null;
  return 5 + taken;
}
export function applyFortitude(s, die, dc) {
  const total = die + KINDS.zombie.saves.con, saved = total >= dc;
  return { s: saved ? { ...s, removed: s.max - 1 } : s, total, saved };
}

// Skeletons take double bludgeoning and are immune to poison.
export function skeletonDamage(amount, type) {
  if (type === 'bludgeoning') return { amount: amount * 2, note: `bludgeoning: skeletons take double, ${amount * 2} each` };
  if (type === 'poison') return { amount: 0, note: 'poison: skeletons are immune, nothing changed' };
  return { amount, note: '' };
}

export function grid(army) {
  const sorted = sortArmy(army);
  const width = Math.max(...sorted.map(s => split(s.name).num));
  const cell = x => String(x).padStart(4);
  const lines = ['     ' + Array.from({ length: width }, (_, i) => cell(i + 1)).join('')];
  for (const squad of new Set(sorted.map(s => split(s.name).squad))) {
    const row = Array(width).fill('');
    for (const s of sorted) if (split(s.name).squad === squad) row[split(s.name).num - 1] = hp(s) || 'x';
    lines.push((squad.padStart(5) + row.map(cell).join('')).trimEnd());
  }
  return lines.join('\n');
}

// Saving throw bonuses (2024 Monster Manual). A skeleton is proficient in none; a zombie in WIS.
export const KINDS = {
  skeleton: { saves: { str: 0, dex: 3, con: 2, int: -2, wis: -1, cha: -3 } },
  zombie: { saves: { str: 1, dex: -2, con: 3, int: -4, wis: 0, cha: -3 }, fortitude: true },
};
export const SAVES = KINDS.skeleton.saves;

// Hands out d20s in order: one each, or two each with adv or dis, keeping the better or worse.
// The bonus is a number, or a function giving each one's bonus.
export function rollSaves(skeletons, dice, bonus, mode) {
  const each = mode ? 2 : 1;
  if (dice.length !== skeletons.length * each) throw new Error(`expected ${skeletons.length * each} dice, got ${dice.length}`);
  return skeletons.map((s, i) => {
    const mine = dice.slice(i * each, (i + 1) * each);
    const die = mode === 'dis' ? Math.min(...mine) : Math.max(...mine);
    return { name: s.name, die, total: die + (typeof bonus === 'function' ? bonus(s) : bonus) };
  });
}
// Meeting the DC passes. Unlike attacks, a 1 or 20 isn't special.
export const splitSaves = (rolls, dc) => ({ passed: rolls.filter(r => r.total >= dc), failed: rolls.filter(r => r.total < dc) });

// Map positions for n tokens in rows, filling right then down from the first one. Up is +y.
export const formation = (first, n, perRow, square) => Array.from({ length: n }, (_, i) => ({
  x: first.x + (i % perRow) * square,
  y: first.y - Math.floor(i / perRow) * square,
}));

const WAYS = { up: [0, 1], north: [0, 1], down: [0, -1], south: [0, -1], left: [-1, 0], west: [-1, 0], right: [1, 0], east: [1, 0] };
// "A1-A5 left 2 down 1" -> who moves and how many squares right and up. Single letters aren't directions, because E is a squad.
export function parseMove(words) {
  const at = words.findIndex(w => Object.hasOwn(WAYS, w.toLowerCase()));
  const help = 'say who, which way and how many squares, like: move C2 up 3';
  if (at < 1) throw new Error(help);
  let right = 0, up = 0;
  for (let i = at; i < words.length;) {
    const way = words[i++].toLowerCase();
    if (!Object.hasOwn(WAYS, way)) throw new Error(help);
    const n = /^\d+$/.test(words[i] ?? '') ? Number(words[i++]) : 1;
    right += WAYS[way][0] * n; up += WAYS[way][1] * n;
  }
  if (!right && !up) throw new Error('that would leave them where they are');
  return { who: words.slice(0, at), right, up };
}

// A spot for each skeleton in rings around center, on the map squares that the first skeleton lines up with.
// Skeletons already on one of those squares keep it, so nobody has to wait for anybody else to move.
export function guardSpots(center, skeletons, taken, square) {
  const snap = (v, ref) => ref + Math.round((v - ref) / square) * square;
  const mid = { x: snap(center.x, skeletons[0].x), y: snap(center.y, skeletons[0].y) };
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const cells = [];
  for (let ring = 1; cells.length < skeletons.length; ring++) {
    const here = [];
    for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++) {
      const cell = { x: mid.x + i * square, y: mid.y + j * square };
      if (Math.max(Math.abs(i), Math.abs(j)) === ring && !taken.some(t => far(t, cell) < square / 2)) here.push(cell);
    }
    cells.push(...here.sort((a, b) => far(a, mid) - far(b, mid)));
  }
  cells.length = skeletons.length;
  const spots = skeletons.map(s => { const at = cells.findIndex(c => far(c, s) < square / 50); return at < 0 ? null : cells.splice(at, 1)[0]; });
  for (const cell of cells) {
    let best = -1;
    skeletons.forEach((s, i) => { if (!spots[i] && (best < 0 || far(s, cell) < far(skeletons[best], cell))) best = i; });
    spots[best] = cell;
  }
  return spots;
}
