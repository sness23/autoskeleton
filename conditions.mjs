// Conditions on skeletons and the ring colors that show them on the map, no I/O.
// State is { conditions: { A1: ['prone'] }, rings: { A1: 'yellow' } }; rings are the ones this program set.

export const CONDITIONS = {
  paralyzed: 'grey', stunned: 'grey', unconscious: 'grey', incapacitated: 'grey', turned: 'grey',
  blinded: 'orange', restrained: 'blue', grappled: 'blue', frightened: 'purple', charmed: 'purple', prone: 'yellow',
};
const ORDER = ['red', 'grey', 'orange', 'blue', 'purple', 'yellow'];
const IMMUNE = ['poisoned', 'exhaustion', 'exhausted'];
export const DISADVANTAGE = ['prone', 'restrained', 'blinded', 'frightened'];
const AUTO_FAIL = ['paralyzed', 'stunned', 'unconscious'];

// The worst one shows.
export function ringFor(conds, dead) {
  const colors = dead ? ['red'] : conds.map(c => CONDITIONS[c]);
  return ORDER.find(c => colors.includes(c)) ?? null;
}

function condition(word) {
  const c = word.toLowerCase();
  if (IMMUNE.includes(c)) throw new Error("skeletons and zombies can't be poisoned or exhausted");
  if (!Object.hasOwn(CONDITIONS, c)) throw new Error(`no condition called ${word}; use one of: ${Object.keys(CONDITIONS).join(', ')}`);
  return c;
}

// "prone A1-A5", "off A3", "off prone", "off prone A". Nothing means: list them.
export function parseCond(words) {
  if (!words.length) return null;
  const off = words[0].toLowerCase() === 'off';
  const rest = off ? words.slice(1) : words;
  if (!rest.length) throw new Error('which skeletons? like: cond off A3');
  const named = !off || Object.hasOwn(CONDITIONS, rest[0].toLowerCase()) || IMMUNE.includes(rest[0].toLowerCase());
  const cond = named ? condition(rest[0]) : null;
  let who = named ? rest.slice(1) : rest;
  if (!who.length) {
    if (!off) throw new Error(`which skeletons? like: cond ${cond} A1-A5`);
    who = ['all'];
  }
  return { off, cond, who };
}

const withConditions = (state, conditions) => ({ ...state, conditions });

export function addCond(state, names, cond) {
  const conditions = { ...state.conditions };
  for (const n of names) if (!(conditions[n] ?? []).includes(cond)) conditions[n] = [...(conditions[n] ?? []), cond];
  return withConditions(state, conditions);
}

// cond null clears them all.
export function clearCond(state, names, cond) {
  const conditions = { ...state.conditions };
  for (const n of names) {
    const left = cond ? (conditions[n] ?? []).filter(c => c !== cond) : [];
    if (left.length) conditions[n] = left; else delete conditions[n];
  }
  return withConditions(state, conditions);
}

export const clearDead = (state, names) => clearCond(state, names, null);

// out: can't act. dis: attack with disadvantage. flat: everyone else.
export function attackGroups(names, state) {
  const groups = { flat: [], dis: [], out: [] };
  for (const n of names) {
    const conds = state.conditions[n] ?? [];
    groups[conds.some(c => CONDITIONS[c] === 'grey') ? 'out' : conds.some(c => DISADVANTAGE.includes(c)) ? 'dis' : 'flat'].push(n);
  }
  return groups;
}

export const autoFails = (names, state, ability) =>
  ['str', 'dex'].includes(ability) ? names.filter(n => (state.conditions[n] ?? []).some(c => AUTO_FAIL.includes(c))) : [];

// The rings to change. onMap has each placed skeleton's ring color (null for none); others are left out.
// A condition or death always shows. A ring is only taken off if it's red or this program put it there.
export function ringPlan(skeletons, state, onMap) {
  const plan = [];
  for (const { name, dead } of skeletons) {
    if (!Object.hasOwn(onMap, name)) continue;
    const want = ringFor(state.conditions[name] ?? [], dead), now = onMap[name] ?? null;
    if (want === now) continue;
    if (want === null && now !== 'red' && now !== state.rings[name]) continue;
    plan.push({ name, color: want });
  }
  return plan;
}

export const inCircle = (p, c) => Math.hypot(p.x - c.x, p.y - c.y) <= c.r;

// saved is { A1: ['prone'], A3: [] }: each skeleton's conditions as they were.
export const restoreConds = (state, saved) => Object.entries(saved).reduce(
  (st, [name, conds]) => conds.reduce((s2, c) => addCond(s2, [name], c), clearCond(st, [name], null)), state);

// Each named skeleton's conditions, for undo.
export const condsOf = (state, names) => Object.fromEntries(names.map(n => [n, state.conditions[n] ?? []]));
