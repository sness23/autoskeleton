# Spell Builds Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `build` command to `skel.mjs` that lists, saves and swaps whole sets of prepared spells on the live D&D Beyond sheet.

**Architecture:** `builds.mjs` holds the pure logic (names, comparing, what to turn off and on). `skel.mjs` reads the spellbook from D&D Beyond's server, sends changes through the sheet's own Redux store, then reads the server again to confirm. Builds are kept in `builds.json`.

**Tech Stack:** Node 22+, no dependencies, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-20-spell-builds-design.md`

## Global Constraints

- No dependencies, no build step. Match the existing code style and plain-language messages.
- Builds: `builds.json` next to `skel.mjs`, `{ name: [spell names] }`. Names are 3+ lowercase letters or digits starting with a letter.
- Never touch cantrips or always-prepared spells.
- The limit is `levelPreparedSpellMaxes[level]` from the sheet (15 now); don't hard-code it.
- Never run `hit`, `hita`, `hitd`, `dmg` or `save dex`-style commands while testing: they post to the shared Game Log.
- `campaign-notes.md` and `scenarios-research.md` have unrelated uncommitted changes. Stage only the files each task names. Don't push.

## Review Focus

1. The open sheet disagrees with the server (a second tab or phone changed it): stop before changing anything and say to reload the sheet. Live check, Task 2.
2. A straight apostrophe in `builds.json` where the sheet has a curly one (Syluné’s Viper): treat them as the same. Test in Task 1.
3. A build naming a spell that has since become always prepared: skip it and don't count it toward the limit. Test in Task 1.
4. A spell listed twice in a hand-edited build: count it once. Test in Task 1.
5. The sheet is already on that build: say so and send nothing. Test in Task 1 (empty plan), live check in Task 2.

---

### Task 1: Build logic and the six builds

**Files:**
- Create: `builds.mjs`, `builds.json`
- Test: `builds.test.mjs`

**Interfaces:**
- Produces, where a `book` is `[{ name, level, prepared, always, ... }]` and extra fields pass through untouched:
  - `isBuildName(name: string | undefined): boolean` (false for `save`)
  - `preparedNames(book): string[]`, sorted, without cantrips and always-prepared spells
  - `planBuild(names: string[], book, limit: number): { off: Spell[], on: Spell[] }`, throws an `Error` on a bad build
  - `matchBuild(builds, book): string | null`, the saved build that equals what's prepared

- [ ] **Step 1: Write the failing tests** in `builds.test.mjs`

```js
const spell = (name, prepared = false, more = {}) => ({ name, level: 1, prepared, always: false, ...more });
const book = [spell('Shield', true), spell('Web', true), spell('Dawn'), spell('Syluné’s Viper'),
  spell('Blight', true, { always: true }), spell('Fire Bolt', true, { level: 0 })];
const names = plan => ({ off: plan.off.map(s => s.name), on: plan.on.map(s => s.name) });

test('only the differences change', () =>
  assert.deepEqual(names(planBuild(['Shield', 'Dawn'], book, 15)), { off: ['Web'], on: ['Dawn'] }));
test('the build already prepared changes nothing', () =>
  assert.deepEqual(planBuild(['Web', 'Shield'], book, 15), { off: [], on: [] }));
test('a straight apostrophe finds the sheet\'s curly one', () =>
  assert.deepEqual(names(planBuild(['Shield', 'Web', "Syluné's Viper"], book, 15)).on, ['Syluné’s Viper']));
test('always-prepared spells and repeats do not count', () =>
  assert.deepEqual(names(planBuild(['Shield', 'Shield', 'Blight', 'Dawn'], book, 2)), { off: ['Web'], on: ['Dawn'] }));
test('bad builds are refused by name', () => {
  assert.throws(() => planBuild(['Shield', 'Wish'], book, 15), /not in your spellbook: Wish/);
  assert.throws(() => planBuild(['Shield', 'Web', 'Dawn'], book, 2), /3 spells.*only 2/);
  assert.throws(() => planBuild(['Fire Bolt'], book, 15), /cantrip.*Fire Bolt/);
});
test('preparedNames and matchBuild leave out cantrips and always-prepared spells', () => {
  assert.deepEqual(preparedNames(book), ['Shield', 'Web']);
  assert.equal(matchBuild({ a: ['Dawn'], b: ['Web', 'Shield'] }, book), 'b');
  assert.equal(matchBuild({ a: ['Dawn'] }, book), null);
});
test('build names', () => {
  assert.deepEqual(['army', 'save', 'ab', undefined].map(isBuildName), [true, false, false, false]);
});
test('each shipped build has 15 different spells, the shared four among them', () => {
  const builds = JSON.parse(fs.readFileSync(new URL('./builds.json', import.meta.url), 'utf8'));
  for (const name of ['army', 'poison', 'trap', 'bigby', 'healer', 'blast']) {
    assert.equal(new Set(builds[name]).size, 15, name);
    for (const s of ['Mage Armor', 'Shield', 'Misty Step', 'Counterspell']) assert.ok(builds[name].includes(s), `${name}: ${s}`);
  }
});
```

- [ ] **Step 2: Run** `node --test builds.test.mjs`. Expected: FAIL, cannot find `builds.mjs`.
- [ ] **Step 3: Implement the four functions in `builds.mjs`.** Compare names in lower case with `’` turned into `'`. `matchBuild` must return null, not throw, for a build naming spells that aren't in the book.
- [ ] **Step 4: Write `builds.json`** from the spec's table: the shared four plus each row's 11, one build per line.
- [ ] **Step 5: Run** `node --test`. Expected: all pass, including the 20 that were there before.
- [ ] **Step 6: Commit** `builds.mjs`, `builds.json`, `builds.test.mjs`: "Add spell build logic and six builds".

### Task 2: The `build` command

**Files:**
- Modify: `skel.mjs` (import, `HELP` after the `shield 2` line, new section after `acSpell`, one line in `command()` before the `hp` case)
- Modify: `README.md`, `playbook.md`, `how-it-works.md`, `CLAUDE.md` (add `builds.mjs` to the architecture list)

**Interfaces:**
- Consumes: everything Task 1 produces; `API`, `STORE` and `tab.evaluate` in `skel.mjs`.
- Produces: `async function build(words: string[])`, reached by `if (cmd === 'build') return build(args);`

- [ ] **Step 1: Read the book.** `readBook()` returns `{ book, limit, stale }`:
  - `book` comes from the server (`api('character/' + characterId)`), each entry `{ name, level, prepared, always, spellId: s.definition.id, id: s.id, entityTypeId: s.entityTypeId, characterClassId }`, from every `classSpells` group.
  - `limit` is `classes[0].definition.spellRules.levelPreparedSpellMaxes[classes[0].level]`.
  - `stale` is true when any spell's `prepared` differs between the server and `store.getState().character.classSpells`.
- [ ] **Step 2: Send changes.** For each spell, all of `off` before any of `on`, 150 ms apart:

```js
send('SPELL_PREPARED_SET', { spellId, characterClassId, entityTypeId, id, prepared })
```

  This is the payload the sheet's own Prepare button sends. The store updates before the save finishes, so success is judged by the server: call `readBook()` once a second, up to 10 times, until `planBuild` returns nothing left to do.
- [ ] **Step 3: Write `build(words)`:**

| Typed | Does |
|---|---|
| `build` | One line per saved build with its spells; marks the match with `<- prepared now`, or ends with "what's prepared now isn't a saved build; to keep it: build save NAME" |
| `build NAME` | Stale: throw "the sheet is out of date; close any other sheet tabs, reload it and try again". Unknown name: throw, listing the saved names. Otherwise print `off: ...` and `on: ...`, change them, then print `15 of 15 prepared, build trap`. Nothing to change: print `trap is already prepared` |
| `build save NAME` | Check `isBuildName`, refuse when stale or over the limit, write `preparedNames(book)` to `builds.json`, say `saved` or `replaced` and how many spells |

  If the server still differs after 10 seconds, throw an error naming the spells that didn't change.
- [ ] **Step 4: Update `HELP` and the docs.** HELP and README get:

```
  build              list your saved spell builds, and which one is prepared now
  build trap         prepare that build's spells on the sheet, after a long rest
  build save trap    remember what's prepared on the sheet now, under a name
```

  `playbook.md`: a row in the command table. `how-it-works.md`: the `SPELL_PREPARED_SET` payload, and that the store can be ahead of the server.
- [ ] **Step 5: Run** `node --check skel.mjs && node --test`. Expected: no output from the check, all tests pass.
- [ ] **Step 6: Check it live without changing anything:** `printf 'build\nbuild army\nbuild nope\nq\n' | node skel.mjs`. Expected: `army` marked as prepared now, `army is already prepared`, then an error listing the names. If `army` doesn't match, the user has changed spells: stop and ask before the next steps.
- [ ] **Step 7: Check one spell live.** Temporarily add `"onespell"` to `builds.json`: `army` without Magic Missile. Run `build onespell`, expect `off: Magic Missile` and `14 of 15 prepared`; run `build army`, expect `on: Magic Missile` and `15 of 15 prepared`. Remove `onespell`.
- [ ] **Step 8: Check a whole swap and the stale guard live.** `build trap`, then `python3 -B helper.py spells` shows trap's 15. For the guard, change only the server with a `PUT` to `spell/prepared` (same payload plus `characterId`) for one spell, expect `build army` to refuse, then reload the sheet and expect `build army` to work.
- [ ] **Step 9: Confirm the sheet ends on `army`** with `build`, and that a page reload still shows it.
- [ ] **Step 10: Commit** the five changed files: "Add build command to swap prepared spells".
