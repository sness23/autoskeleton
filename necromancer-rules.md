# The Necromancer: rules notes

✅ **Checked 2026-12-14 against sness's live D&D Beyond character data**: Wizard 10, subclass **Necromancer** (Arcana Unleashed), campaign **Stormsworn** (6697464). INT modifier +5 (rechecked 2026-12-15), proficiency bonus +4.

## Subclass features (from the character data)
| Lvl | Feature | Horde relevance |
|-----|---------|-----------------|
| 3 | **Necromancy Savant**: free Necromancy spells in your spellbook | — |
| 3 | **Necromancy Spellbook**: necrotic resistance; Skeleton or Zombie familiar (it can attack using your attack); **Undead Vitality** (when you cast a Necromancy spell from a slot, one undead within 60 ft regains HP equal to the slot level + 10) | Heals the horde |
| 6 | **Grave Power**: Arcane Recovery also removes 1 Exhaustion; your necrotic damage ignores Resistance | — |
| 6 | **Undead Thralls**: Animate Dead always prepared; **one free cast with no slot per long rest**; **whenever you cast it, its effective level goes up by 1**. **Undead Fortitude**: +INT mod + ½ wizard level = **+10 HP**. **Withering Strike**: each hit by your undead within 60 ft deals **+5 necrotic** | **Main source of skeletons** |
| 10 | **Harvest Undead**: when you become Bloodied, use your Reaction to drop one of your undead to 0 HP and regain 10 HP | Skeletons as spare HP |
| 14 | **Death's Master**: Bolster Undead (temp HP to all of them), Extinguish Undead (they explode for necrotic damage) | Later |

## Animate Dead with Undead Thralls (+1 effective level on every cast)
Spell text checked in the character data. Each cast either creates **1** undead **or** reasserts control over up to **4** you already have, +2 either way per level above 3rd. This assumes your DM counts Thralls' "effective level" as a higher slot.

| Cast with | Effective level | Create | or keep |
|-----------|-----------------|--------|---------|
| 3rd-level slot | 4th | 3 | 6 |
| 4th-level slot | 5th | 5 | 8 |
| 5th-level slot | 6th | 7 | 10 |
| Free Thralls cast | 4th | 3 | 6 |

## Horde size at level 10

| | Skeletons |
|---|---|
| Create in one day | **48** |
| Keep control of per day | **78** |
| Most at once, starting from none | **96** |
| Most at once, with an army already built up | **126** |

Each long rest gives 10 casts of Animate Dead. Each cast either creates or keeps:

| Casts | Effective level | Create | Keep |
|-------|-----------------|--------|------|
| 2 x 5th-level slot | 6th | 7 x 2 = 14 | 10 x 2 = 20 |
| 3 x 4th-level slot | 5th | 5 x 3 = 15 | 8 x 3 = 24 |
| 3 x 3rd-level slot | 4th | 3 x 3 = 9 | 6 x 3 = 18 |
| Free Thralls cast | 4th | 3 | 6 |
| Arcane Recovery (one 5th-level slot) | 6th | 7 | 10 |
| **Total** | | **48** | **78** |

Arcane Recovery needs a short rest and works once per long rest, so more short rests don't add casts.

### Casting on both sides of a long rest
Control lasts 24 hours and a long rest refills everything:
- **62:** create 48 in the evening, long rest, then both 5th-level slots in the morning (48 + 14). Everything else is left for the day.
- **96, from none:** create 48, long rest, create 48.
- **126, with an army:** keep 78, long rest, create 48. It lasts until the 78 reach 24 hours; after that, 78 can be kept each day.

### Why the drow's 4-hour trance doesn't raise the maximum
After a long rest you must wait 16 hours before starting another, so a third round always comes just too late:

| Hour | |
|------|---|
| 0 | Finish round 1, start trance |
| 4 | Round 2 |
| 20 | Earliest next trance |
| 24 | Slots are back, but control of round 1 has just run out |

If the DM ignored the 16-hour wait, 5 rounds would fit in 24 hours: 240 skeletons.

### The catches
When control lapses, the spell says a skeleton stops obeying you. What it does next is up to the DM.
All of this spends every 3rd-level-and-up slot. You need a pile of bones per skeleton.
You command them with one Bonus Action: only those within 60 ft, and the same command for any you command together.

## Skeleton stats with your bonuses
- AC 14. HP 13 + 10 (Undead Fortitude) = **23**.
- **Shortbow:** +5 to hit, range 80/320, **1d6+3 piercing + 5 necrotic** (Withering Strike, if within 60 ft of you).
- **Shortsword:** +5 to hit, **1d6+3 piercing + 5 necrotic**.
- Average damage per hit is about 11.5. **48 skeletons with 60% hits deals about 330 damage per round.**

## ⚠️ The "Skeleton Archers - Volley" custom action on your sheet is miscalculated
Currently it is set to: stat = DEX (yours), not proficient, no to-hit override, so **+1 to hit**, and damage `1d6 + 5 fixed`, which shows as 1d6+6 because it adds your DEX.
Better settings: **to-hit override +5**, damage **1d6+3** piercing, and add the 5 necrotic as a note or a second action. Or add **Skeleton** under **Extras**, which gives the real stat block.

## The DMG alternative: mob rules
The DMG's mob table resolves attacks without rolling. The tool could offer it as a "fast mode".

## Sources
- The live character data (character-service v5), fetched via your browser session
- [Animate Dead (2024)](https://www.dndbeyond.com/spells/2618853-animate-dead)
- [Undead horde thought experiment (UA version)](https://againstalloddsmesbg.blogspot.com/2026/06/the-undead-horde-thought-experiment.html)
