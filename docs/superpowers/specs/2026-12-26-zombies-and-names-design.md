# Zombies, the `slam` command, and named dead (design)

Asked for by the user 2026-12-26, for the session on Sunday 2026-12-27.

## Intent

Nezznar (the user's drow necromancer) grows his army to about **70: 60 skeletons and 10 zombies**, "fully ridiculous by the end". Each undead is renamed after someone the party killed in the user's own earlier campaign (`~/data/svaults/dnd`, where the user was DM), so the players across the table recognize their old victims. Glasstaff, Nezznar's dead friend, is the main zombie.

Success on Sunday: the user (or Claude) can run skeleton volleys and zombie slams side by side, hurt and save mixed groups correctly, and every token on the map and Extra on the sheet reads like "A1 Nosk".

## Goals

- **Zombies are tracked and attack.** HP, conditions, map, saves, and their own attack volley.
- **`slam`** rolls one Slam per living, able zombie; `slama` / `slamd` for advantage and disadvantage. Then `dmg N` and `N` work on that volley exactly as after `hit`.
- **`hit` rolls only skeletons.** Zombies never roll bow attacks.
- **Names:** Extras are named `<label> <name>`, e.g. `A1 Nosk`, `Z1 Glasstaff`. Every command still targets by label (`A1`, `A1-A5`, `A`, `Z`, `all`).
- **A roster file** lists each label, name, what they were in life, and where the party killed them. The user can edit it before names are applied.
- **Grow the army** to 60 skeletons (A1–F10; existing A1–E8 keep their labels, new E9–E10 and F1–F10) and 10 zombies (Z1–Z10, Z1 is Glasstaff).

## Non-goals

- No grapple or shove dice for zombies: the target saves against DC 11, the program doesn't roll it. A one-line reminder after `slam` is enough.
- No per-zombie targeting of different enemies in one `slam`. Like `hit`, one volley is one target AC; split with `slam 4` style counts if needed.
- No changes to how skeleton volleys are counted.

## Anti-goals

- Breaking anything the user already uses at the table: `hit`, `dmg`, `hurt`, `heal`, `undo`, `save`, `cond`, `harvest`, `cast`, `map`, `form`, `guard`, `move`, `build` must keep working, with or without names.
- Touching the familiar (the unlabelled Extra) or revealing hidden map tokens.
- Mixing zombie numbers into skeleton volleys or the other way round.

## Constraints

- Plain Node 22+, no dependencies, no build step. Pure logic stays in the tested modules (`volley.mjs`, `army.mjs`, ...); `skel.mjs` stays untested glue (`node --check`).
- `hit`/`slam`/`dmg` post real rolls to the shared Game Log. Test without real rolls where possible (fake page-queue messages, see CLAUDE.md), and live-test only commands that don't roll, or with the dice tray set to "Rolling to DM".
- Ready for Sunday: keep scope to what's here.

## Zombie numbers (2024 Monster Manual Zombie, plus Nezznar's features)

Read the Zombie's definition on the sheet when the first one is added, and use those numbers if they differ.

- AC 8. HP 15 + 10 (Undead Thralls adds the wizard level, as for skeletons' 13 + 10 = 23): **25**. Speed 20.
- Saves: STR +1, DEX −2, CON +3, INT −4, WIS +0, CHA −3.
- Immune to poison damage and the Poisoned condition (and Exhaustion). **Not** vulnerable to bludgeoning.
- **Slam:** +3 to hit, 1d8 + 1 bludgeoning, plus the same +5 necrotic per hit that skeletons get (`necrotic` = INT modifier). Crits add an extra d8, necrotic not doubled — same crit rule as skeletons.
- **Undead Fortitude:** when damage drops a zombie to 0 HP, it makes a CON save, DC 5 + the damage taken, unless the damage is radiant or from a critical hit. On a success it drops to 1 HP instead.

## Approaches (picked in conversation)

1. **Picked: a second custom action on the sheet ("Zombie Horde - Slam") and a `slam` command mirroring `hit`.** Same buttons, same Game Log rolls, same "does a 9 hit?" flow, with a second set of numbers.
2. Rejected: one `hit` rolls skeletons and zombies together. Zombies are melee and skeletons ranged, usually at different targets and ACs, so a combined volley gives wrong totals.
3. Earlier, the user chose full attack support (this) over tracking zombies without attacks.

## Decided

- **Kind comes from the Extra's creature definition** (Skeleton or Zombie), not from the name. A zombie may sit in any squad; by convention they're squad Z.
- **Label = the first word of the Extra's name.** `A1 Nosk` → label `A1`. A bare `A1` still works. Output shows labels, and names where it helps (e.g. when one drops: "A1 Nosk falls again").
- **`hurt … bludgeoning`** doubles only skeletons; poison does nothing to either kind. When a zombie hits 0 from non-radiant damage, roll Undead Fortitude through the sheet's dice (like `save` does) and set it to 1 HP on a success. `hurt Z1 14 crit` (or the word `crit` anywhere after the amount) skips the save. Undo restores the state from before the hurt, Fortitude included.
- **`save`** uses each creature's own bonuses.
- **Conditions:** poisoned can't be given to zombies or skeletons (both immune); other conditions work as now, and `attackGroups` (who can attack, who rolls at disadvantage) applies to zombies for `slam` the way it applies to skeletons for `hit`.
- **`harvest` and `cast`** (Undead Vitality) work on either kind.
- **Names:** generated from the old campaign's kills (counted in `campaign-notes.md`, "The wagon of the dead"). Real names where the vault has them (Glasstaff, Nosk, King Grol, Brughor, Ruxithid, Vhalak, Vyerith, Klarg if he died there); invented names that fit the kind and place for the rest (Cragmaw goblins, Redbrands, Cragmaw bugbears, hobgoblins, cultists, the 5 drow brothers). Skeletons come from humanoid dead too (bones of goblins, Redbrands, ...).
- **Roster file:** `roster.json` in the repo, one entry per label: `{ "label": "A1", "name": "Nosk", "was": "bugbear, leader at Cragmaw Hideout", "kind": "skeleton" }`. The user reviews it; a command applies it to the sheet and the map.

## Calls made after the builder check (Claude's calls, flagged to the user)

- **One volley at a time, tagged with its kind.** `hit` or `slam` starts a volley of that kind; `dmg N` and bare `N` apply to the open one. At the table: finish the skeletons (`hit` → ask → `dmg`), then the zombies (`slam` → ask → `dmg`). A hand roll of either action joins a volley of its own kind, and a roll of the other kind starts a new volley.
- **Claude creates the "Zombie Horde - Slam" custom action** through the page's login, as for Rotting Claw: melee, +3 to hit, 1d8 bludgeoning. The sheet adds a stat modifier to damage, so set it so the die is a d8; the volley code recovers the die as `total - constant` and applies `ZOMBIE`, so the sheet's own bonus doesn't matter. `--slam-action NAME` overrides the name, like `--action`.
- **Roster sources:** the user asked for "the humanoids that the players killed", so skeletons and zombies are both named after humanoid dead, not the undead bodies listed in `campaign-notes.md`.
- **All 70 exist before Sunday (the user's answer).** After the code is done and tested, with the user's go: create the slam action, add 12 skeletons (E9, E10, F1–F10) and 10 zombies (Z1–Z10), rename all 70 from the roster, and place the new tokens and rename the old ones on the map (needs the map hosted). The plan ends with these as a live checklist.

## Left to the builder

- How to rename Extras (the sheet's Customize form as `helper.py add` does, or a character-service call found the way the custom-action call was found) and how to rename existing map tokens (rename in place, or unmap and re-place keeping positions).
- How `helper.py add` creates zombies (Manage Extras search for the 2024 Monster Manual Zombie, Max HP 25) and names on creation.
- Where the per-kind numbers live (e.g. `ZOMBIE` next to `SKELETON` in `volley.mjs`, per-kind save tables in `army.mjs`).
- How the volley remembers which kind it is, so `dmg` after `slam` uses zombie numbers and a d8.
- Exact output wording, the grapple reminder line, and doc updates (`README.md` and `HELP` in sync, `playbook.md`, `how-it-works.md`, `campaign-notes.md`).
