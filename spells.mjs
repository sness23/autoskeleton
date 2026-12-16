// Spells that change your own AC. D&D Beyond doesn't apply them, so they go in the sheet's
// "Additional Misc Bonus" for AC, and its note says which are on, like "Mage Armor + Shield".
export const AC_SPELLS = { mage: { name: 'Mage Armor', bonus: 3 }, shield: { name: 'Shield', bonus: 5 } };

const listed = notes => (notes ?? '').split('+').map(s => s.trim()).filter(Boolean);
export const isOn = (misc, spell) => listed(misc.notes).some(n => n.toLowerCase() === spell.name.toLowerCase());

// misc is { value, notes }. Bonuses the player added by hand are kept.
export function setSpell(misc, spell, on) {
  if (isOn(misc, spell) === on) return misc;
  const rest = listed(misc.notes).filter(n => n.toLowerCase() !== spell.name.toLowerCase());
  return {
    value: (Number(misc.value) || 0) + (on ? spell.bonus : -spell.bonus) || null,
    notes: (on ? [...rest, spell.name] : rest).join(' + ') || null,
  };
}
