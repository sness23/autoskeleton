// Askeletor's self-heals and Undead Vitality, no I/O.

// Half or less, but not down.
export const bloodied = ({ hp, max }) => hp > 0 && hp <= Math.floor(max / 2);

// Life Manipulation rolls up to 2 unused Hit Dice.
export const hitDiceToRoll = (level, used) => Math.max(0, Math.min(2, level - used));

export const heals = (hp, max, amount) => Math.min(max, hp + amount);

// The living skeleton missing the most HP within 60 feet (12 squares; diagonals count as one).
// skeletons come in label order, so ties go to the first; spots are map positions by name.
export function vitalityTarget(skeletons, me, spots, square) {
  let best = null;
  for (const s of skeletons) {
    const p = spots[s.name];
    if (!p || s.hp <= 0 || s.hp >= s.max) continue;
    if (Math.max(Math.abs(p.x - me.x), Math.abs(p.y - me.y)) / square > 12 + 1e-6) continue;
    if (!best || s.max - s.hp > best.max - best.hp) best = s;
  }
  return best?.name ?? null;
}
