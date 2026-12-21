# Spell builds: swap prepared spells with one command

Short design (a small change). 2026-12-20.

## Why

Askeletor (Wizard 10) can change all prepared spells on a Long Rest. The user has several play styles (army, poison, trap, Bigby's Hand, healer, opening blast) and wants to switch between them at the table with one command, instead of unticking and ticking ~30 boxes on the sheet. The user runs `skel.mjs` themselves and also has Claude run it, so both must work.

## Goals

- `build` lists the saved builds and says which one matches the sheet now.
- `build NAME` shows what will change (spells off, spells on), then prepares exactly that build's spells on the live sheet.
- `build save NAME` saves what's prepared on the sheet now under a name, so a build can be tweaked by hand on the sheet and kept.
- Ship with the six builds below.

## Non-goals

- Cantrips. A 2024 wizard swaps only one cantrip per Long Rest, so they stay put.
- Always-prepared spells (Animate Dead, Necromancy Adept's five). They aren't ticked and can't be unticked; builds leave them alone.
- Adding spells to the spellbook, checking that a Long Rest happened, or enforcing concentration rules. The table decides.

## Anti-goals

- Leaving the sheet half-changed with no word about it. If a change fails partway, say which spells did and didn't change.
- A sheet that disagrees with D&D Beyond afterwards (the two-tabs problem in playbook.md).

## Approaches

- **A. A `build` command in `skel.mjs`, builds kept in `builds.json` (picked).** Works mid-session without quitting; matches how `form` keeps layouts in `layouts.json`.
- B. The same in `helper.py`. Needs a second terminal at the table; `helper.py` is mostly Claude's admin tool.
- C. Clicking each Prepare box on the sheet. About 30 clicks a swap and breaks with page changes.

## Decided

- Builds live in `builds.json` next to `skel.mjs`: `{ name: [spell names] }`. Names are 3+ lowercase letters, like layout names.
- Spell changes go through the sheet's own Redux store, the way `mage`, `shield` and `helper.py slots` already change slots (`STORE`'s `send`). The sheet then saves and redraws itself, so no reload is needed and the open page stays correct. The bundle has `character.SPELL_PREPARED_SET` (with `_COMMIT`) and a character-service `spell/prepared` endpoint behind it.
- Refuse a build that names a spell not in the spellbook, or has more than the prepared limit (`levelPreparedSpellMaxes`, 15 at level 10). Say which spells.
- Only send changes: untick spells not in the build, tick spells that are; skip spells already right.
- `SPELL_PREPARED_SET` takes `{ spellId, characterClassId, entityTypeId, id, prepared }` (read from the sheet's code). Test on one spell and switch it back before doing a whole build.
- The open page can be ahead of or behind what D&D Beyond saved. If they differ before a change, refuse and ask for a reload.
- After changing, read the saved character back from D&D Beyond and report `15 of 15 prepared, build trap`, or list any spell that didn't take.
- Keep the logic that compares a build with the sheet (what to turn off and on, validation) pure and tested, like `volley.mjs` and `army.mjs`.
- Add the commands to `HELP` and the README, and a line to playbook.md.

## Left to the builder

- Whether to send changes one at a time with a short wait, or all at once.
- Whether the pure logic goes in a new `builds.mjs` or an existing module.

## The six builds

Every build also has Mage Armor, Shield, Misty Step and Counterspell.

| Build | The other 11 |
|---|---|
| army | Magic Missile, Nystul's Magic Aura, Wither and Bloom, Fireball, Protection from Energy, Summon Undead, Wall of Fire, Alustriel's Mooncloak, Dawn, Spirit Lantern, Wall of Force |
| poison | Summon Undead, Syluné's Viper, Ray of Sickness, Blindness/Deafness, Wither and Bloom, Fireball, Raulothim's Psychic Lance, Synaptic Static, Steel Wind Strike, Spirit Lantern, Stinking Cloud |
| trap | Wall of Force, Blindness/Deafness, Raulothim's Psychic Lance, Synaptic Static, Fireball, Steel Wind Strike, Dimension Door, Thunder Step, Wither and Bloom, Spirit Lantern, Banishment |
| bigby | Bigby's Hand, Blindness/Deafness, Fireball, Wither and Bloom, Raulothim's Psychic Lance, Synaptic Static, Steel Wind Strike, Spirit Lantern, Dimension Door, Web, Wall of Fire |
| healer | Alustriel's Mooncloak, Life Transference, Wither and Bloom, Nystul's Magic Aura, Spirit Lantern, False Life, Backlash, Syluné's Viper, Dispel Magic, Protection from Energy, Greater Invisibility |
| blast | Sickening Radiance, Dawn, Immolation, Wall of Fire, Fireball, Synaptic Static, Steel Wind Strike, Raulothim's Psychic Lance, Thunder Step, Magic Missile, Spirit Lantern |

Spell names must match the sheet exactly (Syluné's Viper uses a curly apostrophe on the sheet).
