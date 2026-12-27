# Zombies, `slam` and Named Dead Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let `skel.mjs` run a mixed army of 60 skeletons and 10 zombies named like "A1 Nosk", with a `slam` volley for zombies, then grow and rename the live army before Sunday.

**Architecture:** Pure rules go in the tested modules: labels and per-kind numbers in `army.mjs`, the zombie attack numbers and volley kind in `volley.mjs`, and the names in a checked-in `roster.json` with its own test. `skel.mjs` reads each Extra's creature type, keeps the label as `name` and the full sheet name as `full`, and routes rolls from two custom actions into one volley tagged with its kind. `helper.py` learns to add zombies and to rename Extras from the roster.

**Tech Stack:** Node 22+ (built-in `WebSocket`, `node:test`), no dependencies; Python 3 with `websocket-client` for `helper.py`.

**Spec:** `docs/superpowers/specs/2026-12-26-zombies-and-names-design.md`

## Global Constraints

- Plain Node 22+, no dependencies, no build step, no linter. Pure logic in the tested modules; `skel.mjs` is checked with `node --check skel.mjs`.
- `hit`, `hita`, `hitd`, `slam`, `slama`, `slamd` and `dmg` post real rolls to the shared Game Log. Don't run them to test; use the page queue (`window.__skel<pid>`) or commands that don't roll.
- Never touch the familiar (the unlabelled "Skeleton" Extra) and never print hidden map tokens.
- Zombie numbers: AC 8, HP 25 (15 + 10), saves STR +1, DEX −2, CON +3, INT −4, WIS +0, CHA −3; immune to poison and Poisoned; not vulnerable to bludgeoning; Slam +3 to hit, 1d8 + 1 bludgeoning, plus `necrotic` (5) per hit; crits add one die, necrotic not doubled.
- Undead Fortitude: damage that drops a zombie to 0 HP → CON save, DC 5 + the damage taken, unless the damage is radiant or a critical hit; success → 1 HP.
- Labels: the first word of the Extra's name, `[A-Z]+\d+`. Skeletons A1–F10 (60), zombies Z1–Z10 (10), Z1 is Glasstaff.
- The slam action is named exactly `Zombie Horde - Slam`; `--slam-action NAME` overrides it.
- `README.md` usage stays in sync with `HELP` in `skel.mjs`.

## Review Focus

1. **Old bare names.** An Extra still named just `A1` (before renaming, or added later without a name) must work exactly as a named one. → Task 1 test `labelOf accepts a bare label`.
2. **Mixed targets.** `hurt A9-Z2 14 bld` with skeletons and zombies in one target list: skeletons take 28, zombies 14, and both lines print. → Task 1 test `damageFor doubles bludgeoning only for skeletons`.
3. **A zombie hit by damage it can't survive even with Fortitude, or with temp HP.** The DC uses the damage taken (after doubling, before temp HP soaks). A zombie that had 0 HP already is skipped. → Task 1 tests under `fortitudeDC`.
4. **Hand rolls during the other kind's volley.** A Volley roll made by hand while a slam volley is open starts a skeleton volley, never joins the zombie one. → Task 2 test `a roll of the other unit starts a new volley`.
5. **Names with spaces and apostrophes on the map.** "Z1 Glasstaff", "B3 Grik'tar": token matching uses the full name, so a renamed Extra is still found and selected. → covered by Task 3's live check (`map`, `move`) and Task 5's roster test (names are letters, spaces, apostrophes and hyphens only).

---

### Task 1: Labels and per-kind rules in `army.mjs`

**Files:**
- Modify: `army.mjs`
- Test: `army.test.mjs`

**Interfaces:**
- Produces:
  - `labelOf(name: string): string | null`: the first word if it matches `^[A-Z]+\d+$`, else null. `isLabel(name)` becomes `labelOf(name) !== null`. The internal `split` works on `labelOf(name)`, so objects whose `name` is `"A1 Nosk"` or `"A1"` both sort and pick.
  - `kindOf(definitionName: string): 'skeleton' | 'zombie' | null` by `/zombie/i`, `/skeleton/i`.
  - `KINDS = { skeleton: { saves: {...} }, zombie: { saves: {...}, fortitude: true } }` with the save tables from Global Constraints (skeleton table unchanged). `SAVES` stays exported as `KINDS.skeleton.saves`.
  - `damageFor(kind, amount, type): number`: poison → 0 for both kinds; bludgeoning → `amount * 2` for skeletons only; else `amount`.
  - `splitDamage(words)` also accepts a trailing word `crit` (after the amount, or after the type) and returns `crit: true|false`.
  - `fortitudeDC(before, after, taken, type, crit): number | null`: `5 + taken` when `before.kind === 'zombie'`, `hp(before) > 0`, `hp(after) === 0`, `type !== 'radiant'` and `!crit`; else null.
  - `applyFortitude(s, die, dc): { s, total, saved }`: `total = die + KINDS.zombie.saves.con`; saved when `total >= dc`, then `s.removed = s.max - 1`.
  - `rollSaves(creatures, dice, bonus, mode)`: `bonus` may be a number or a function `s => number`.

- [ ] **Step 1: Write the failing tests** in `army.test.mjs`:
  - `labelOf accepts a bare label`: `labelOf('A1') === 'A1'`, `labelOf('AA12') === 'AA12'`.
  - `labelOf takes the first word`: `labelOf('A1 Nosk') === 'A1'`, `labelOf("Z1 Glasstaff") === 'Z1'`, `labelOf('Skeleton') === null`, `labelOf('') === null`, `labelOf(null) === null`.
  - `pick and sortArmy work on named extras`: an army with names `['B1 Tam', 'A2 Snig', 'A1 Nosk']` sorts to A1, A2, B1 and `pick(army, ['A1-A2'])` returns the two A's; `pick(army, ['A'])` returns the A squad.
  - `kindOf reads the creature type`: `'Skeleton'` → skeleton, `'Zombie'` → zombie, `'Ogre Zombie'` → zombie, `'Wolf'` → null.
  - `zombie saves`: `KINDS.zombie.saves` deep-equals `{ str: 1, dex: -2, con: 3, int: -4, wis: 0, cha: -3 }`; `SAVES === KINDS.skeleton.saves`.
  - `damageFor doubles bludgeoning only for skeletons`: `damageFor('skeleton', 14, 'bludgeoning') === 28`, `damageFor('zombie', 14, 'bludgeoning') === 14`, `damageFor('zombie', 14, 'poison') === 0`, `damageFor('skeleton', 9, 'fire') === 9`, `damageFor('zombie', 9, null) === 9`.
  - `splitDamage reads crit`: `splitDamage(['Z1','14','crit'])` → `{ words: ['Z1'], amount: '14', type: null, crit: true }`; `splitDamage(['Z1','14','fire','crit'])` → type `'fire'`, crit true; `splitDamage(['A1','14'])` → crit false. Existing splitDamage tests keep passing (add `crit: false` where they deep-equal).
  - `fortitudeDC`: zombie 25/25 hurt by 30 → after hp 0 → `fortitudeDC(before, after, 30, 'slashing', false) === 35`; radiant → null; crit → null; a skeleton → null; a zombie still above 0 → null; a zombie already at 0 before → null; a zombie with 5 temp HP and 10 HP left hit by 16 (after 0) → DC 21 (the damage taken, not what got through).
  - `applyFortitude`: zombie max 25 at 0 HP, die 17, dc 19 → `{ total: 20, saved: true }` and `hp(s) === 1`; die 15, dc 19 → total 18, saved false, hp stays 0.
  - `rollSaves takes a bonus per creature`: two creatures `{name:'A1',kind:'skeleton'}`, `{name:'Z1',kind:'zombie'}`, dice `[10, 10]`, bonus `s => KINDS[s.kind].saves.dex` → totals 13 and 8. The existing number-bonus test still passes.

- [ ] **Step 2: Run to verify they fail**
  Run: `node --test army.test.mjs`
  Expected: FAIL (`labelOf is not a function` and friends).

- [ ] **Step 3: Implement** the Produces list in `army.mjs`. Keep `skeletonDamage` (its tests and callers go away in Task 3; delete it then if unused, with its tests).

- [ ] **Step 4: Run to verify they pass**
  Run: `node --test`
  Expected: all pass, 0 fail.

- [ ] **Step 5: Commit**
  `git add army.mjs army.test.mjs && git commit -m "Labels as the first word, and zombie rules in army.mjs"`

---

### Task 2: Zombie numbers and volley kind in `volley.mjs`

**Files:**
- Modify: `volley.mjs`
- Test: `volley.test.mjs`

**Interfaces:**
- Produces:
  - `ZOMBIE = { hitBonus: 3, dmgBonus: 1, necrotic: 5 }`.
  - `newVolley(unit = 'skeleton') → { unit, attacks: [], damage: [] }`.
  - `addRoll(volley, roll)`: `roll.unit` is optional. If it is set and differs from `volley.unit`, the roll goes into `newVolley(roll.unit)`. Otherwise unchanged behaviour (a to-hit after damage starts a new volley of the same unit).
  - `summarize` and `toHitRows` are unchanged: they already read the die as `total - constant`, so a d8 works.

- [ ] **Step 1: Write the failing tests** in `volley.test.mjs`:
  - `newVolley defaults to skeletons`: `newVolley().unit === 'skeleton'`, `newVolley('zombie').unit === 'zombie'`.
  - `a roll of the other unit starts a new volley`: a zombie volley with 2 attacks + `addRoll(v, { type: 'to hit', total: 12, constant: 5, unit: 'skeleton' })` → unit skeleton, 1 attack. Same for a damage roll of the other unit (unit switches, damage has 1, attacks 0).
  - `rolls without a unit stay in the volley`: unchanged behaviour for rolls with no `unit`.
  - `zombie damage uses the d8 and +1`: volley with 2 to-hit rolls (dice 15 and 4 → totals with ZOMBIE 18 and 7), ac 10, damage rolls with dice 6 and 8 → `summarize(v, { ac: 10, ...ZOMBIE })` gives hits 1, needed 1, piercing 7, necrotic 5, total 12, ignored 1.

- [ ] **Step 2: Run to verify they fail**
  Run: `node --test volley.test.mjs`
  Expected: FAIL (`ZOMBIE` undefined, unit undefined).

- [ ] **Step 3: Implement** the Produces list.

- [ ] **Step 4: Run to verify they pass**
  Run: `node --test`
  Expected: all pass.

- [ ] **Step 5: Commit**
  `git add volley.mjs volley.test.mjs && git commit -m "Zombie attack numbers and volleys that know their unit"`

---

### Task 3: Wire zombies, names and `slam` into `skel.mjs`

**Files:**
- Modify: `skel.mjs`, `conditions.mjs` (one message), `README.md`, `playbook.md`, `how-it-works.md`, `CLAUDE.md`
- Test: `node --check skel.mjs`, `node --test`, a fake-queue run (below)

**Interfaces:**
- Consumes: Task 1's `labelOf`, `kindOf`, `KINDS`, `damageFor`, `fortitudeDC`, `applyFortitude`, `rollSaves(creatures, dice, bonus, mode)`, `splitDamage(...).crit`; Task 2's `ZOMBIE`, `newVolley(unit)`, `addRoll` with `roll.unit`.
- Produces (inside `skel.mjs`):
  - `loadArmy()` returns `{ id, name: <label>, full: <sheet name>, kind, owner, ownerId, removed, temp, max }` for Extras with a label and a kind. Everything that keys by label (conditions, layouts, `pick`, rings plan) keeps using `name`.
  - Option `slam-action` (default `Zombie Horde - Slam`).
  - `unitRules(unit)`: skeleton → `rules`; zombie → `{ ac: rules.ac, hitBonus: ZOMBIE.hitBonus, dmgBonus: ZOMBIE.dmgBonus, necrotic: rules.necrotic }`.

- [ ] **Step 1: `loadArmy`** returns the shape above: `name: labelOf(c.name)`, `full: c.name`, `kind: kindOf(c.definition?.name ?? '')`, keeping only entries where both are non-null.

- [ ] **Step 2: Map names.** Where the code matches text shown on the map or in the Token Browser, compare against `s.full`, not `s.name`: `addToken(s.full, s.owner)` in `placeOnMap`, and the `menuName(map) !== ...` / `title !== ...` checks in `move` and token selection (around the current lines 540, 665–671, 768–774). Messages keep showing `s.full`.

- [ ] **Step 3: Two actions.** `click(which)` and `clickWith(choice)` take the action name as a parameter; `clickMany(which, n, choice)` uses the action for `volley.unit`. `take()` accepts messages whose `m.data.action` is either action name, tags each roll with `unit` from the action (Volley → skeleton, Slam → zombie), prints `--- new volley ---` when `addRoll` switches unit or starts a new one, and prints `damage d8` for zombie damage. `report()` and `dmg` use `unitRules(volley.unit)`; the summary line says `BLUDGEONING` instead of `PIERCING` for zombies.

- [ ] **Step 4: `hit` and `slam`.** `HIT` keeps `hit/hita/hitd`; add `SLAM = { slam: undefined, slama: 'advantage', slamd: 'disadvantage' }`. `hitAll(cmd, unit)` filters the living army to that kind before `attackGroups`, starts `newVolley(unit)`, and errors `no skeletons standing` / `no zombies standing`. `slam N` works like `hit N`. After a slam volley's to-hit list prints, add one line: `  Grapple or shove instead: the target makes a STR or DEX save against DC 11.`

- [ ] **Step 5: `hurt`.** In `changeHp`, replace the single `skeletonDamage` amount with `damageFor(s.kind, typed, type)` per creature. Print one note per kind present when it changes anything (`bludgeoning: skeletons take double, 28 each`, `poison: skeletons and zombies are immune, nothing changed`). Creatures whose amount is 0 are left out of the write. For each zombie with a `fortitudeDC(...)`, throw that many d20s in one `throwDice(n)` call, `applyFortitude`, and print e.g. `Z1 Glasstaff: Undead Fortitude 20 vs DC 19, stays up at 1 HP` or `... 12 vs DC 35, destroyed`. The undo entry is built from `before`, so `undo` restores the HP from before both the damage and the save. Heal is unchanged. Delete `skeletonDamage` from `army.mjs` and its tests if nothing uses it now.

- [ ] **Step 6: Saves.** `rollSave` passes `s => KINDS[s.kind].saves[ability]` and the header shows each kind present, e.g. `DEX save: skeletons +3, zombies -2, DC 15`.

- [ ] **Step 7: Names in output.** When creatures drop to 0 (`changeHp`, `harvest`), add a line `  <full> falls again` for each whose `full` differs from its label. `grid` and the HP list keep using labels.

- [ ] **Step 8: Wording.** `conditions.mjs`'s immune message becomes `"skeletons and zombies can't be poisoned or exhausted"` (update its test). `HELP` and `README.md`: add `slam`, `slama`, `slamd`, `slam 10`, the `crit` word for `hurt`, and that names are "A1 Nosk" with labels used in commands. `playbook.md`: zombie turn order (finish skeletons, then zombies). `how-it-works.md`: two actions routed by name, labels from the first word, `full` for map matching. `CLAUDE.md`: army.mjs line mentions kinds and labels.

- [ ] **Step 9: Verify without rolling**
  Run: `node --check skel.mjs && node --test`
  Expected: no output from `--check`; all tests pass.
  Then run `printf 'hp\ncond\nq\n' | timeout 120 node skel.mjs` (not `save`, which throws real dice).
  Expected: the HP grid prints the existing A–E squads as before (names are still bare labels on the live sheet at this point).
  Fake-queue check: start `node skel.mjs` in the background, push into `window.__skel<pid>` one message with `data.action: 'Zombie Horde - Slam'`, `rollType: 'to hit'`, `total: 18, constant: 3`, then one with the Volley action, and check the output shows a zombie to-hit `#1 to hit 18`, then `--- new volley ---` and a skeleton to-hit. Use `DRAIN` and `take()` in `skel.mjs` for the message fields. Stop the program you started.

- [ ] **Step 10: Commit**
  `git add skel.mjs army.mjs army.test.mjs conditions.mjs conditions.test.mjs README.md playbook.md how-it-works.md CLAUDE.md && git commit -m "Zombies, slam and named extras in skel.mjs"`

---

### Task 4: `helper.py` adds zombies and renames from the roster

**Files:**
- Modify: `helper.py`, `playbook.md`

**Interfaces:**
- Consumes: `roster.json` (Task 5's format: a list of `{ label, name, was, kind }`).
- Produces:
  - `helper.py add --zombie Z1 Z2 ...`: same flow as skeletons, searching `zombie`, row heading exactly `Zombie`, source exactly `Monster Manual`, checks AC 8 and group 6 after each add, default Max HP 25 (`--hp` still overrides). `nameBox` and the unnamed-row checks accept `Zombie` as well as `Skeleton`, and labels with a name after them.
  - `helper.py rename [--dry]`: for each labelled Extra whose label is in `roster.json` and whose name isn't already `<label> <name>`, rename it to `<label> <name>`. Refuse if an Extra's kind doesn't match the roster's `kind` for that label. `--dry` prints the planned renames and changes nothing.

- [ ] **Step 1: Find how the sheet saves a creature's name.** The sheet's code calls `character/v5/creature` with PUT (found 2026-12-26 next to `creature/hp`). Read the call site in the sheet's scripts (search the bundle text around `"creature")`, as `how-it-works.md` "Adding a custom action" describes) to get the payload. If the PUT can't be pinned down, rename through the Customize panel's name field the way `add` types names.
  Expected: a payload shape written into `how-it-works.md` under a new "Renaming an Extra" heading.

- [ ] **Step 2: Implement `rename` and `add --zombie`** per the Produces list. `check_labels` already allows `Z1`.

- [ ] **Step 3: Verify with no live change**
  Run: `python3 helper.py rename --dry`
  Expected: one line per existing Extra A1–E8, `A1 -> A1 <name>`, and nothing for labels that aren't on the sheet yet. No familiar in the list.

- [ ] **Step 4: Commit**
  `git add helper.py playbook.md how-it-works.md && git commit -m "helper.py: add zombies, rename extras from the roster"`

---

### Task 5: The roster

**Files:**
- Create: `roster.json`, `roster.test.mjs`
- Modify: `campaign-notes.md` (the army section)

**Interfaces:**
- Produces: `roster.json`, a JSON list of 70 `{ "label": "A1", "name": "Nosk", "was": "bugbear chief, Cragmaw Hideout (session 2)", "kind": "skeleton" }`.

- [ ] **Step 1: Write the failing test** `roster.test.mjs`:
  - `the roster has 70`: 60 entries with kind `skeleton` labelled exactly A1–A10 … F1–F10, and 10 with kind `zombie` labelled Z1–Z10.
  - `labels and names are unique`.
  - `Glasstaff leads the zombies`: the Z1 entry's name is `Glasstaff`.
  - `names are safe on the sheet and map`: each name matches `^[A-Z][A-Za-z' -]*$` and `label + ' ' + name` is at most 32 characters; each `was` is non-empty.

- [ ] **Step 2: Run to verify it fails**
  Run: `node --test roster.test.mjs`
  Expected: FAIL (no `roster.json`).

- [ ] **Step 3: Write `roster.json`** from the old campaign's kills (`~/data/svaults/dnd`: `levels.md` XP lists, `dnd-s*.md`, `npcs/`; the tally is in `campaign-notes.md`, "The wagon of the dead"). Only humanoid dead (the user's ask). Real names where the vault has them, checking each was actually killed there: Glasstaff, Nosk, King Grol, Brughor, Ruxithid, Klarg. Invented names that fit the kind for the rest: Cragmaw goblins and bugbears, Redbrands, hobgoblins, cultists. Zombies: Z1 Glasstaff, Z2–Z6 the 5 drow from Talhundereth (session 14: two brothers and three companions; give them drow names), Z7–Z10 the strongest named dead (King Grol, Brughor, Klarg or the Hobgoblin Captain, Nosk). `was` says what they were and where they fell, with the session. Doppelgangers (Vhalak, Vyerith) aren't humanoid, so they're left out.

- [ ] **Step 4: Run to verify it passes**
  Run: `node --test`
  Expected: all pass.

- [ ] **Step 5: Note it** in `campaign-notes.md`'s army section: 60 skeletons and 10 zombies, named from `roster.json`, Glasstaff as Z1.

- [ ] **Step 6: Commit**
  `git add roster.json roster.test.mjs campaign-notes.md && git commit -m "Roster: name the army after the party's victims"`

---

## Live checklist (after the final review; needs the user's go, and the map hosted for steps 5–6)

1. **Slam action:** create `Zombie Horde - Slam` on the sheet with the custom-action calls in `how-it-works.md`: melee, `rangeId` 1, range 5, `statId` 1 (STR), not proficient, 1d8, `damageTypeId` 1 (bludgeoning), `fixedValue` 0. Reload and read its row: it must show a d8. (The volley code replaces the sheet's bonuses with `ZOMBIE`.)
2. **Add 12 skeletons:** `python3 helper.py add E9 E10 F1 F2 F3 F4 F5 F6 F7 F8 F9 F10`.
3. **Add 10 zombies:** `python3 helper.py add --zombie Z1 Z2 Z3 Z4 Z5 Z6 Z7 Z8 Z9 Z10`. Read one zombie's definition from the character data and check it against the zombie numbers in Global Constraints; tell the user if they differ.
4. **Rename:** `python3 helper.py rename --dry`, show the user, then `python3 helper.py rename`. Then `printf 'hp\nq\n' | node skel.mjs` shows 70 standing: A–F full and Z1–Z10.
5. **Map:** `form save before` first. Check that the existing tokens now show the new names (open one token's menu); if they kept their old names, `helper.py unmap` and `map` them again, then `form before`. Then `map E9-E10 F Z` and arrange with `form` or `guard`.
6. **Update `campaign-notes.md`** (70 in the army) and tell the user which steps ran and anything that didn't match.
