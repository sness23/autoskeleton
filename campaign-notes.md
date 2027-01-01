# Campaign notes

Where things were left, and advice worked out along the way. Last updated 2026-12-28. The live sheet and map are the truth; check them first.

## Next session

Sunday 2026-12-27 was cancelled. The next one is hoped for in about two weeks, around Sunday 2027-01-10. Everything is ready and nothing has to be redone:

- **Army:** 70 undead on the sheet (60 skeletons A1–F10, 10 zombies Z1–Z10), all at full HP, all named. On the Old Owl Well map, all 70 are packed around Nezznar with `guard`.
- **Spells:** the `main` build is prepared (15 of 15). See "Prepared spells" below.
- **Animate Dead upkeep:** keeping 70 takes 72 maintenance a day, which uses every slot from 3rd to 5th except one 3rd. If game time passes before the fight, that's the day's casting. See `animate-dead.md`.

**On the day:**

1. Open the sheet on Chrome 9222 (Actions tab) and the map on Chrome 9223. Reload the sheet if `skel.mjs` says it isn't linked to the campaign.
2. `node skel.mjs`, then `hp` to see all 70 standing.
3. Before any test roll, set the dice tray to "Rolling to DM"; real rolls go to the shared Game Log and can't be undone.
4. Under fog, clear an area around Nezznar first: tokens can only be moved where the map is revealed. `map` centers the view on Nezznar before placing new tokens.
5. Skeletons attack with `hit` and `dmg`; zombies with `slam`. Damage to them with `hurt A1-A5 14 bld`.

## Where we are: Old Owl Well

So far this has been the user trying things out, hosting the session from their own second browser as DM, not a game with the group. The map is from Lost Mine of Phandelver (not Dragon of Icespire Peak). **No spoilers:** only what the user has seen or said belongs here.

- A ruined keep, about 65 feet across inside, with broken walls and several gaps.
- A red and white tent in the northwest. The user says a friendly Red Wizard of Thay is in it.
- A well in the west of the courtyard.
- A round tower in the northeast, about 40 feet across. The only gap seen is in its southwest side, about one square wide.
- 12 zombies inside the tower, seen once the fog was cleared. They may belong to the wizard (a guess), so the plan is to talk first.

**The idea for meeting the wizard:** `form keep`, then `guard E`, so a squad comes along instead of all 70 (`form keep` was saved with the old 48). Ask about the tower, and about trading spells. Copying one costs 50 gp and 2 hours per spell level; Nezznar has 34 gp.

## The army

- **Since 2026-12-26: 70 undead.** 60 skeletons (A1–F10, 23 HP) and 10 zombies (Z1–Z10, 25 HP), each named from `roster.json` after someone the party killed in the old campaign, from the old campaign's maps and XP lists (`~/data/svaults/dnd/named-monsters.md`). A1–C8 are the ones the DM named back then ("A1 Yeemik Ironbelly", "B1 Zarg Fangmire"); C9–F10 never had names at the table, so Nezznar learned them with Speak with Dead ("C9 Harl Venn", a Redbrand). Zombies: Z1 Glasstaff, Z2–Z5 the drow (Nythalyn and Yanthendel Henlifel, Thiala Sharne, Vellios Keethe), Z6 Honna the medusa, Z7–Z10 King Grol, Klarg, Brughor Axe-Biter, Nosk. They are all his "friends" now. Zombies roll `slam` ("Zombie Horde - Slam" on the sheet).
- On 2026-12-26 all 70 were placed on the map and packed around Nezznar with `guard` ("70 skeletons around you"). The formation `named` is saved in `layouts.json`.
- `form keep` (five squads inside the walls) was saved when there were 48, so it only places A1–E8.

### Animate Dead per slot (zombies or skeletons)

Full write-up, with maintenance explained: `animate-dead.md`.

Undead Thralls casts it one level higher. Each cast either makes new undead or keeps control of ones you have.

| You spend | Counts as | New zombies | or Keep control of |
|---|---|---|---|
| 3rd-level slot | 4th | 3 | 6 |
| 4th-level slot | 5th | 5 | 8 |
| 5th-level slot | 6th | 7 | 10 |
| Free Thralls cast (once a day) | 4th | 3 | 6 |

| A full day | Casts | New | Keep |
|---|---|---|---|
| 3rd-level slots | 3 | 9 | 18 |
| 4th-level slots | 3 | 15 | 24 |
| 5th-level slots | 2 | 14 | 20 |
| Free Thralls cast | 1 | 3 | 6 |
| Arcane Recovery (one 5th) | 1 | 7 | 10 |
| **Total** | **10** | **48** | **78** |

Slot by slot, like the sheet's slot boxes (new zombies, or keep in brackets):

| Slot level | Slot 1 | Slot 2 | Slot 3 | Total |
|---|---|---|---|---|
| 3rd | 3 (6) | 3 (6) | 3 (6) | 9 (18) |
| 4th | 5 (8) | 5 (8) | 5 (8) | 15 (24) |
| 5th | 7 (10) | 7 (10) | | 14 (20) |
| Free Thralls cast | 3 (6) | | | 3 (6) |
| Arcane Recovery | 7 (10) | | | 7 (10) |
| **All** | | | | **48 (78)** |

Keeping all 70: both 5ths, all three 4ths, two 3rds, the free cast and Arcane Recovery (20 + 24 + 12 + 6 + 10 = 72), which leaves one 3rd-level slot. Casting takes 1 minute, so it's done before a fight.

## Nezznar

**Who he is (2026-12-24):** Nezznar the Black Spider, a drow wizard with the Drow Lineage. He was the villain in the user's own earlier campaign, where the user was the DM, and now the user plays him here.

**Backstory** (from the DM notes in `~/data/svaults/dnd/npcs/Nezznar.md`):
- **Early life:** born male in Menzoberranzan, so counted as lesser by the priestesses. He chose to become indispensable, through magic and information, and built a web of spies across the Underdark and the surface: the Black Spider.
- **The Forge of Spells:** he went after the legendary Forge of Spells in Wave Echo Cave. He hired goblins, made the Redbrands' wizard Glasstaff (Iarno Albrek) his partner, and used two doppelgangers, Vhalak and Vyerith, as his eyes and blade.
- **Losing everything:** the party killed Glasstaff, his only real friend, and wore his head as a trophy. They cleared Wave Echo Cave, and Vhalak and Vyerith died covering his escape. He fled into the Underdark with only the **Spider Staff**.
- **Escaping them:** the party beat him more than once, and every time he got away. The first time he used Misty Step and Dash. After that he went invisible, so the party changed their builds to track him better the next time.
- **Now:** he's alone for the first time in his life. He's cold and patient, but grief and rage are slipping through. That's why the dead serve him now: they can't betray him, and they can't die on him twice.
- **Habits:** speaks in a silky, venomous voice. Never shows his back, stands in shadow, and touches his chest where Glasstaff used to stand. Fights from behind minions and always keeps a way out.

| | |
|---|---|
| AC | 13; 16 with Mage Armor; 21 with Mage Armor and Shield (Cloak of Protection, attuned, since 2026-12-18) |
| Ability scores | STR 8, DEX 14, CON 15, INT 20, WIS 12, CHA 8 (point buy redone 2026-12-24: base 8/14/14/15/12/8) |
| HP | 62 |
| Spell slots | 4 / 3 / 3 / 3 / 2, all unused |
| Spell save DC | 17 |
| Magic items | Cloak of Protection: +1 AC and +1 to all saves |

**Feats (changed 2026-12-18; Lucky 2026-12-23):** Lucky (origin, from the Merchant background), Ability Score Improvement (+2 INT) at 4, Necromancy Adept (+1 INT) at 8: INT 20. War Caster was dropped, so there is no advantage on concentration saves. Necromancy Adept always prepares Inflict Wounds, Ray of Enfeeblement, Vampiric Touch, Blight and Raise Dead. Casting a necromancy spell from a slot, Animate Dead included, can spend up to 2 Hit Dice to heal the total plus the slot level. At level 12 there's another feat: Resilient (CON) is the plan, which also takes CON 15 to 16.

**Skills (changed 2026-12-22):** Arcana +13 (Wizard skill, plus Scholar expertise), Investigation +9, Animal Handling +5, Perception +5 (passive 15, from Elf), Persuasion +3, Navigator's tools. Stealth, Sleight of Hand and thieves' tools went with the Criminal background (now +2). Medicine was swapped out for Arcana, because expertise on a WIS skill only gives +1 underneath it, and Medicine is rarely rolled. It's +1 now. A **Healer's Kit** (in the pack) stabilizes someone at 0 HP with no roll. Arcana covers naming a spell as it's cast, magic items, glyphs and wards.

**Armor:** War Caster doesn't give armor training, and a wizard can't cast in armor they aren't trained in. So Mage Armor, plus asking the DM for a **Cloak of Protection** (uncommon, +1 AC and saves): AC 16, or 21 with Shield. Bracers of Defense (rare, +2) also work with Mage Armor. Elven Chain (rare) trains you to wear it and gives 16, but replaces Mage Armor.

**Prepared spells (2026-12-26): the `main` build, 15 of 15.** `main` is the user's everyday list, tailored from army to keep concentration down to 4 (Summon Undead, Wall of Force, Mooncloak, Greater Invisibility); hold only one per fight. Changed 2026-12-26: Psychic Lance, Synaptic Static and Greater Invisibility replaced Hold Monster, Dawn and Wall of Fire. Swap with `build NAME` in `skel.mjs` on a long rest; `build` lists all seven builds. To change main, tick spells on the sheet and `build save main`. The sheet's counter says 15; it lets you tick a 16th (shown in a different color), but that's over the limit. 16 at level 11.

| Level | Spells |
|---|---|
| 1 | Mage Armor, Ray of Sickness, Shield |
| 2 | Mirror Image, Misty Step, Wither and Bloom |
| 3 | Counterspell, Fireball, Summon Undead |
| 4 | Greater Invisibility, Raulothim's Psychic Lance |
| 5 | Alustriel's Mooncloak, Spirit Lantern, Synaptic Static, Wall of Force |

Always prepared too: Animate Dead, plus Necromancy Adept's five. The `mage` and `shield` commands need Mage Armor and Shield prepared (every build has them).

**Cantrips:** Fire Bolt, Create Bonfire (concentration; from Xanathar's), Mind Sliver, Mage Hand, Prestidigitation, plus Dancing Lights (drow) and Toll the Dead (necromancer).

**Damage types against undead and cold:** Grave Power makes Nezznar's necrotic ignore resistance, but not immunity. Undead are nearly all immune to poison, and often can't be charmed or frightened, so Hypnotic Pattern and Hold Person are weak. Cold creatures resist cold. Backups: radiant (Dawn; Sunbeam at level 11), fire (Fire Bolt, Create Bonfire, Fireball, Wall of Fire), force (Magic Missile, Bigby's Hand), psychic (Mind Sliver). Ask the DM whether Grave Power covers the skeletons' Withering Strike necrotic.

- Concentration: Wall of Force, Bigby's Hand, Wall of Fire, Summon Undead, Alustriel's Mooncloak, Web, Stinking Cloud, Create Bonfire. Only one at a time, and without War Caster there's no advantage on the save, so keep skeletons between Nezznar and the enemy.
- Only two 5th-level slots, and they are also the best Animate Dead casts (7 skeletons each).

**Combo: Nystul's Magic Aura + Spirit Lantern.** Spirit Lantern (5th, no concentration, 10 minutes) collects a soul fragment from each enemy that dies in its 60-foot dim light, up to 5. As a Bonus Action a fragment can do Drain Life (4d8+5 necrotic, CON save for half), Ward Ally (attacks against them have disadvantage), or Repair Undead (an undead heals 4d8+5). Nystul's Mask makes Nezznar or an ally count as undead, so Repair Undead can heal them. Ask the DM whether Undead Vitality then heals Nezznar too.
- Cast Nystul's on the same creature every day for 30 days and it lasts until dispelled; then it needn't be prepared.

**Healing yourself: Life Manipulation and Harvest Undead.** The sheet shows both as text only; using them changes nothing on it.
- **Life Manipulation** (Necromancy Adept): casting a necromancy spell from a slot lets Nezznar roll up to 2 unused Hit Dice (d6) and heal the total plus the slot level. No action; self only; 0 dice means no heal. Averages with 2 dice: 10 at 3rd, 11 at 4th, 12 at 5th. 10 Hit Dice, all back on a Long Rest, so at most five full uses a day, and they're the short-rest healing too. Mark used Hit Dice in the sheet's Short Rest window.
- Triggers: Animate Dead, Spirit Lantern, Summon Undead, Wither and Bloom, and the feat's Inflict Wounds, Ray of Enfeeblement, Vampiric Touch, Blight, Raise Dead. Not Toll the Dead (a cantrip uses no slot).
- **Undead Vitality** (Necromancy Spellbook, level 3): the same trigger, a necromancy spell from a slot, heals one undead Nezznar can see within 60 feet for the slot level + wizard level: 12/13/14/15 at 2nd/3rd/4th/5th now, more each level. No action, no Hit Dice, no limit. It also works on the familiar or a Summon Undead spirit. Heal the most hurt skeleton; by hand that's `heal A3 15` today.
- **The free Animate Dead** (Undead Thralls, once per Long Rest) uses no slot, so it triggers neither Life Manipulation nor Undead Vitality. Undead Thralls' +1 level doesn't raise the heal either: it uses the slot actually spent.
- If Nystul's makes Nezznar count as undead, Undead Vitality might heal Nezznar too. Try it.
- **Additional Spells** (Necromancy Adept): with slots of each level, that level's spell is always prepared: Inflict Wounds (1st), Ray of Enfeeblement (2nd), Vampiric Touch (3rd), Blight (4th), Raise Dead (5th), all five now. They don't count toward the 15, can't be unprepared, needn't be in the spellbook, and use normal slots (they can be upcast). All necromancy, so they trigger Life Manipulation and Undead Vitality. Raise Dead uses up a 500 gp diamond. Inflict Wounds is a cleric spell, so Grave Power ("Wizard spells") may not let it ignore necrotic resistance; Blight, Vampiric Touch and Ray of Enfeeblement are on the wizard list.
- Necromancy Savant adds one free necromancy spell to the book with each new spell level: at level 11 (6th level), Create Undead or Circle of Death.
- **Harvest Undead** (Necromancer): right after Nezznar becomes Bloodied (31 HP or less) without dropping to 0, a Reaction reduces one visible controlled undead to 0 HP and heals 10 (wizard level). No Hit Dice, no use limit, but it takes the Reaction Shield and Counterspell need.
- Planned `skel.mjs` commands: `harvest A7`, and `cast 5` for Life Manipulation plus Undead Vitality on the most hurt skeleton within 60 feet.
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

- **Fireball is the big danger.** The most skeletons one could hit: 44 of 48 in a 6 by 8 block, 25 in the `keep` squads, and all 48 plus Nezznar in `guard`. Groups 8 or more squares apart can't share one.
- In practice, 28 damage with a DC 15 DEX save destroyed the 23 who failed and left the other 25 on 9 HP.
- Skeletons are immune to poison and take double bludgeoning damage.
- Their saves: STR +0, DEX +3, CON +2, INT -2, WIS -1, CHA -3.
- An ordinary zombie (from memory, the DM may differ): AC 8, about 15 HP, speed 20 feet, and it can save to stay up at 0 HP unless the hit was a critical. Through a narrow gap they can only come out a few at a time.
- Orders and the +5 necrotic need the skeletons within 60 feet of Nezznar.

**Ray of Sickness + Putrid spirit (2026-12-26).** Ray of Sickness replaced Magic Missile in army. Cast Summon Undead as the **Putrid** spirit. Its Rotting Claw paralyzes a target that has the Poisoned condition until the end of the target's next turn, with **no save**. Ray of Sickness (1st, no concentration, ranged spell attack, 2d8 poison) poisons until the end of your next turn, and the spirit acts right after you, so: Ray, then Claw, same turn. Its Festering Aura also poisons anyone who starts a turn next to it and fails a CON save. Melee hits on a paralyzed target within 5 ft are crits, and attacks have advantage. Doesn't work on creatures immune to poison (undead, constructs, many fiends). The spirit gets half the spell level in attacks (1 at 3rd, 2 at 5th). The sheet has a **Putrid Spirit - Rotting Claw** custom action on the Actions tab: +9 to hit, 1d6+8 slashing (set for 5th; at 3rd it's 1d6+6, at 4th 1d6+7). `skel.mjs` doesn't count its rolls.

**Spider Staff (2026-12-24).** Nezznar carries his old Spider Staff (attuned, quarterstaff). 10 charges, regains 1d6+4 at **dusk**. Web costs 2 charges (DC 15) and Spider Climb 1, with no spell slot and nothing to prepare. If the last charge is spent, roll a d20: on a 1 it crumbles. Hits with it deal +1d6 poison. So Web came back out of army, poison, healer and blast (Magic Missile, Steel Wind Strike, Protection from Energy and Magic Missile are back); only bigby still prepares it. The staff's DC 15 is lower than Nezznar's own 17, so cast Web from a slot when the save really matters. Web (concentration) restrains: advantage against the target, and its attacks and DEX saves have disadvantage. Fire burns it (2d4).

**Zombie platoon (plan, 2026-12-24).** Zombies grapple, they can't restrain. The combo is **grapple + prone**: one zombie grapples (speed 0), another shoves the target prone. Standing costs half your speed, and half of 0 is 0, so it can't get up. Attacks from within 5 feet have advantage, and its attacks have disadvantage.
- **About 4 per enemy, 8 to 12 in all:** one grapples, one shoves, two add a second grapple or a backup, otherwise they Slam with advantage. Each grapple is separate, so the enemy spends an action escaping each one. More than 4 crowds the 8 squares around a Medium enemy, and every zombie is one skeleton archer fewer.
- **Limits:** the grapple or shove DC is only 11 (STR 13, +2), so strong monsters pass it. Medium zombies can only grab up to Large. Speed 20, so send them a round early. Undead Fortitude often keeps them up at 0 HP.
- **Web does restrain**, so Web plus zombies covers both.
- `skel.mjs` only knows skeletons. Zombies would need their own saves, no bludgeoning weakness, Undead Fortitude and a Slam.

**The wagon of the dead (2026-12-26).** Nezznar travels with a wagon of everyone the party killed in the user's old campaign (counted from the XP lists in `~/data/svaults/dnd/levels.md`), ready to raise.
- **Main zombie: Glasstaff** (Iarno Albrek), his only real friend. The party beheaded him; Grizzik wore the head on his belt, so the body has no head, or Nezznar wants it back.
- **Humanoids, for zombies (about 143, maybe 130 after double counts):** 88 goblins, 27 bugbears (Nosk, King Grol), 9 Redbrands, 6 hobgoblins, 6 cultists, Brughor the orc, and **5 drow**: the drow brothers and their three companions, killed at Talhundereth in session 14, looking for their father who had joined the cult of the obelisk. In this game they're Nezznar's brothers.
- **Undead with bodies, for skeletons (about 62):** 22 ghouls (mostly dwarves), 11 ash zombies, 10 revenants, 7 ashenwights, 6 dwarf zombies, 3 skeletons, 2 ogre zombies, 1 wight.
- **Bigger bones, if allowed:** the ogre, 5 wolves, 10 giant spiders, 6 gricks, the hydra, the beholder Golcuus.
- **His escapes from the party:** Wave Echo Cave (session 8: Misty Step and Dash, not invisible), and the Talhundereth crypt with the hydra and revenants (session 16, invisible). The party changed their builds to track him after that.

**Lucky (2026-12-23).** Alert was swapped for Lucky, so the background changed from Criminal to Merchant (INT +2, CON +1). DEX lost Criminal's +1, so on 2026-12-24 point buy moved 2 points from CHA (10 to 8) to DEX (13 to 14), keeping AC. 4 Luck Points a long rest: spend one for advantage on any d20 roll, or to give an attack against Nezznar disadvantage. Best use: concentration saves, since there's no War Caster. Initiative is now +2, with no swap.

- **Using it on D&D Beyond (two steps, not linked):** right-click the roll's button (attack, save, skill, initiative) and choose Advantage; the menu resets to flat each time it opens. Then tick a box under **Luck Points** on the Actions tab (4 boxes, back on a long rest).
- **Against an attack:** the DM rolls it, so say "I spend a luck point, roll that with disadvantage", then tick a box.
- **Concentration:** when hit while holding Wall of Force or Mooncloak, right-click the CON save and choose Advantage.

## What was built on 2026-12-15

`save` and `dc`, `form save` and named arrangements, `mage` and `shield`, `move`, `guard`, and in `helper.py`: `grid`, `place`, `self` and `slots`. The README explains the `skel.mjs` commands.
