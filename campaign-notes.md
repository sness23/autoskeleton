# Campaign notes

Where things were left, and advice worked out along the way. Last updated 2026-12-15. The live sheet and map are the truth; check them first.

## Where we are: Old Owl Well

So far this has been the user trying things out, hosting the session from their own second browser as DM, not a game with the group. The map is from Lost Mine of Phandelver (not Dragon of Icespire Peak). **No spoilers:** only what the user has seen or said belongs here.

- A ruined keep, about 65 feet across inside, with broken walls and several gaps.
- A red and white tent in the northwest. The user says a friendly Red Wizard of Thay is in it.
- A well in the west of the courtyard.
- A round tower in the northeast, about 40 feet across. The only gap seen is in its southwest side, about one square wide.
- 12 zombies inside the tower, seen once the fog was cleared. They may belong to the wizard (a guess), so the plan is to talk first.

**The idea for meeting the wizard:** `form keep`, then `guard E`, so 8 skeletons come along instead of 48. Ask about the tower, and about trading spells. Copying one costs 50 gp and 2 hours per spell level; Askeletor has 34 gp.

## The army

- 48 skeletons, A1 to E8, all at 23 HP.
- On the map they were last packed around Askeletor with `guard`, at column 1, row 2. Four were standing on the tent.
- `form keep` sends them back to five squads inside the walls.

## Askeletor

| | |
|---|---|
| AC | 12; 15 with Mage Armor; 20 with Mage Armor and Shield |
| HP | 62 |
| Spell slots | 4 / 3 / 3 / 3 / 2, all unused |
| Spell save DC | 17 |
| Magic items | none |

**Feats (changed 2026-12-18):** Alert (origin), Ability Score Improvement (+2 INT) at 4, Necromancy Adept (+1 INT) at 8: INT 20. War Caster was dropped, so there is no advantage on concentration saves. Necromancy Adept always prepares Inflict Wounds, Ray of Enfeeblement, Vampiric Touch, Blight and Raise Dead. Casting a necromancy spell from a slot, Animate Dead included, can spend up to 2 Hit Dice to heal the total plus the slot level. At level 12 there's another feat: War Caster or Resilient (CON) is the plan.

**Armor:** War Caster doesn't give armor training, and a wizard can't cast in armor they aren't trained in. So Mage Armor, plus asking the DM for a **Cloak of Protection** (uncommon, +1 AC and saves): AC 16, or 21 with Shield. Bracers of Defense (rare, +2) also work with Mage Armor. Elven Chain (rare) trains you to wear it and gives 16, but replaces Mage Armor.

**Prepared spells (2026-12-18), 15 of 15.** The sheet lets you tick more than 15, but the rules don't.

| Level | Spells |
|---|---|
| 1 | False Life, Mage Armor, Magic Missile, Shield |
| 2 | Misty Step, Nystul's Magic Aura, Wither and Bloom |
| 3 | Counterspell, Summon Undead |
| 4 | Dimension Door |
| 5 | Alustriel's Mooncloak, Bigby's Hand, Spirit Lantern, Steel Wind Strike, Wall of Force |

Always prepared too: Animate Dead, plus Necromancy Adept's five. Fireball and Hypnotic Pattern are in the book but not prepared. The `mage` and `shield` commands need those spells prepared.

- Concentration: Wall of Force, Bigby's Hand, Summon Undead, Alustriel's Mooncloak. Only one at a time, and without War Caster there's no advantage on the save, so keep skeletons between Askeletor and the enemy.
- Only two 5th-level slots, and they are also the best Animate Dead casts (7 skeletons each).

**Combo: Nystul's Magic Aura + Spirit Lantern.** Spirit Lantern (5th, no concentration, 10 minutes) collects a soul fragment from each enemy that dies in its 60-foot dim light, up to 5. As a Bonus Action a fragment can do Drain Life (4d8+5 necrotic, CON save for half), Ward Ally (attacks against them have disadvantage), or Repair Undead (an undead heals 4d8+5). Nystul's Mask makes Askeletor or an ally count as undead, so Repair Undead can heal them. Ask the DM whether Undead Vitality then heals Askeletor too.
- Cast Nystul's on the same creature every day for 30 days and it lasts until dispelled; then it needn't be prepared.
- The downside: things that target undead, like Turn Undead or a paladin's smite bonus, now affect the masked creature. Tell the party.

**Rituals:** Ritual Adept casts any ritual in the spellbook without preparing it and without a slot; it takes 10 minutes longer. Nine in the book (checked 2026-12-18):

| Spell | Level | Use |
|---|---|---|
| Alarm | 1 | Guard the camp for 8 hours |
| Comprehend Languages | 1 | Read or understand any language for an hour |
| Detect Magic | 1 | Sense magic within 30 feet for 10 minutes |
| Find Familiar | 1 | Not needed: the Necromancer feature gives the skeleton familiar |
| Identify | 1 | Learn what a magic item does |
| Tenser's Floating Disk | 1 | Carries 500 lb for an hour: bones for Animate Dead |
| Leomund's Tiny Hut | 3 | A safe dome for 8 hours, for the trance |
| Divination | 4 | One question about the next 7 days; needs a 25 gp offering |
| Rary's Telepathic Bond | 5 | Link up to 8 creatures for an hour |

## Tactics

- **Fireball is the big danger.** The most skeletons one could hit: 44 of 48 in a 6 by 8 block, 25 in the `keep` squads, and all 48 plus Askeletor in `guard`. Groups 8 or more squares apart can't share one.
- In practice, 28 damage with a DC 15 DEX save destroyed the 23 who failed and left the other 25 on 9 HP.
- Skeletons are immune to poison and take double bludgeoning damage.
- Their saves: STR +0, DEX +3, CON +2, INT -2, WIS -1, CHA -3.
- An ordinary zombie (from memory, the DM may differ): AC 8, about 15 HP, speed 20 feet, and it can save to stay up at 0 HP unless the hit was a critical. Through a narrow gap they can only come out a few at a time.
- Orders and the +5 necrotic need the skeletons within 60 feet of Askeletor.

## What was built on 2026-12-15

`save` and `dc`, `form save` and named arrangements, `mage` and `shield`, `move`, `guard`, and in `helper.py`: `grid`, `place`, `self` and `slots`. The README explains the `skel.mjs` commands.
