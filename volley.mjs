// Volley bookkeeping, no I/O. A roll is {type: 'to hit' | 'damage', total, constant}.

// A volley is one unit's attacks: 'skeleton' (Volley) or 'zombie' (Slam).
export const newVolley = (unit = 'skeleton') => ({ unit, attacks: [], damage: [] });

// A to-hit roll after damage has been rolled starts the next volley, and so does a roll of the other unit.
export function addRoll(volley, roll) {
  if (roll.unit && roll.unit !== volley.unit && (roll.type === 'to hit' || roll.type === 'damage')) volley = newVolley(roll.unit);
  if (roll.type === 'to hit') {
    const v = volley.damage.length ? newVolley(volley.unit) : volley;
    return { ...v, attacks: [...v.attacks, roll] };
  }
  if (roll.type === 'damage') return { ...volley, damage: [...volley.damage, roll] };
  return volley;
}

// What a skeleton really rolls; these replace the flat bonuses rolled by the sheet.
export const SKELETON = { hitBonus: 5, dmgBonus: 3, necrotic: 5 };
// A zombie's Slam: +3, 1d8 + 1 bludgeoning, and the same necrotic per hit.
export const ZOMBIE = { hitBonus: 3, dmgBonus: 1, necrotic: 5 };

export function attackResult(roll, ac, hitBonus) {
  const nat = roll.total - roll.constant;
  const total = nat + hitBonus;
  const crit = nat === 20;
  return { nat, total, crit, hit: crit || (nat !== 1 && total >= ac) };
}

export function summarize(volley, { ac = null, hitBonus, dmgBonus, necrotic } = SKELETON) {
  const results = volley.attacks.map(r => attackResult(r, ac ?? Infinity, hitBonus));
  const crits = results.filter(r => r.crit).length;
  const hits = ac === null ? null : results.filter(r => r.hit).length;
  // With a known hit count: the first `hits` damage rolls count in full, the next
  // `crits` rolls count only their dice (the crit's extra dice), and the rest are ignored.
  const full = hits === null || !volley.attacks.length ? volley.damage.length : hits;
  const needed = hits === null ? null : hits + crits;
  let piercing = 0, necroticSum = 0, ignored = 0;
  volley.damage.forEach((r, i) => {
    const dice = r.total - r.constant;
    if (i < full) { piercing += dice + dmgBonus; necroticSum += necrotic; }
    else if (i < full + crits) piercing += dice;
    else ignored++;
  });
  return { attacks: results.length, hits, crits, needed, rolled: volley.damage.length,
    piercing, necrotic: necroticSum, total: piercing + necroticSum, ignored };
}

// One row per to-hit number, highest first. `damageRolls` is how many damage rolls to make
// if that number is the lowest that hits (each crit needs one extra). Nat 1s come last and never hit.
export function toHitRows(volley, hitBonus) {
  const results = volley.attacks.map(r => attackResult(r, Infinity, hitBonus));
  const rows = [];
  let damageRolls = 0;
  const add = (label, group, rollsEach) => {
    if (!group.length) return;
    damageRolls += group.length * rollsEach;
    rows.push({ label, count: group.length, damageRolls: rollsEach ? damageRolls : null });
  };
  add('CRIT', results.filter(r => r.crit), 2);
  const normal = results.filter(r => !r.crit && r.nat !== 1);
  for (const t of [...new Set(normal.map(r => r.total))].sort((a, b) => b - a)) add(String(t), normal.filter(r => r.total === t), 1);
  add('nat 1', results.filter(r => r.nat === 1), 0);
  return rows;
}
