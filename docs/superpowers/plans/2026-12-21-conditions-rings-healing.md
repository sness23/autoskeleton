# Conditions, Rings and Healing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `cond`, `rings`, `circle` targets, condition-aware `hit` and `save`, red rings on death, `harvest` and `cast` to `skel.mjs`.

**Architecture:** Two new pure modules, `conditions.mjs` and `healing.mjs`, hold the rules and are tested with `node --test`. `skel.mjs` gets the page scripts (map rings, overlays, Askeletor's HP and Hit Dice) and the commands. Conditions and the rings the program set live in `conditions.json` (not committed).

**Tech Stack:** Node 22+, no dependencies, Chrome DevTools Protocol, D&D Beyond's sheet store and Maps page state.

**Spec:** `docs/superpowers/specs/2026-12-21-conditions-rings-healing-design.md`

## Global Constraints

- Plain Node 22+, no dependencies, no build step, no linter.
- **Never reveal hidden map contents.** Every map read filters inside the page to the user's own character, own companions, and overlays with `hidden: false`. Never print, log or return raw map state, even while debugging.
- Don't bypass D&D Beyond's permissions (no conditions on companion tokens).
- Never touch the familiar: only Extras whose names pass `isLabel` (`A1`).
- Before changing a token's ring, check the name in its menu matches, as `dragTo` does before a drag.
- Map clicks need real mouse events (`Input.dispatchMouseEvent`); `.click()` does nothing on the canvas or the Ring menu. Pace from Node, not with page timers.
- Live test rolls: set the sheet's dice tray to "Rolling to DM" first, tell the user, set it back after. `hit`, `hitd` and `dmg` post to the shared Game Log; test them only with the tray on DM, and as few as possible.
- Ring colors and order: red, grey, orange, blue, purple, yellow (the spec's table).
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Commit locally on a `conditions` branch; don't push.

## Review Focus

1. A skeleton not on the map, or the map tab closed: conditions still saved, the rings named as not updated, no crash.
2. A ring the user set by hand (green on A4) stays while A4 is healthy, through `cond` on others and `rings`; a condition or death on A4 replaces it.
3. `undo` after a `hurt` that killed a prone skeleton: HP, `prone` and the yellow ring all come back.
4. Two visible circles, one hidden by the DM: the hidden one is never used and never mentioned.
5. `cast` with 1 or 0 unused Hit Dice, and with no skeleton hurt within 60 feet.

Each has a test in the task that owns it (Tasks 2, 3) or a live check (Tasks 4, 6).

---

### Task 1: Spikes on the live pages

No product code. Findings go into `how-it-works.md` under a new "Conditions, rings and healing" section; the later tasks build on them.

**Files:**
- Modify: `how-it-works.md`
- Scratch scripts only in the session scratchpad.

**Interfaces:**
- Produces (as written findings, each with the exact field or action name):
  - F1 where a token's ring color is in the map's React state, and its values (`'yellow'`, none);
  - F2 the click path to set a ring: select the token, how the token menu's "Ring" item is opened, the aria-labels `Add a {color} ring to the token` and `Remove the color ring from the token`;
  - F3 how overlays are ordered (newest last?) and whether `size` is radius or diameter;
  - F4 the sheet action and fields to set Askeletor's HP (`removedHitPoints`, temp HP) and to read max HP;
  - F5 the sheet action to set used Hit Dice (`classes[0].hitDiceUsed`);
  - F6 the Game Log message for a tray throw of d6s (`dieType` `'d6'`, values).

- [ ] **Step 1: F1 and F2.** With the map on port 9223, read one of the user's companion tokens (filtered as `readMap` does) and find the ring field. Set a ring on one skeleton by hand through CDP mouse events, read it back, then remove it. Tell the user beforehand that one ring will flash on the map.
Expected: the field name and the exact click sequence; the ring is gone afterwards.
- [ ] **Step 2: F3.** Ask the user to draw a circle with a 20-foot radius (the drawing tool shows the size). Read visible circle overlays only.
Expected: `size` × (1 / square) is 4 (radius) or 8 (diameter); the order field or array order that says which is newest.
- [ ] **Step 3: F4 and F5.** In the sheet store, find the action types that set the character's removed HP and `hitDiceUsed` (search the store's reducers or the sheet's own Short Rest / HP controls). Test each by changing a value by 1 and back, confirming with the character service (`character/v5/character/<id>`).
Expected: both action names and payloads; the values are back where they started.
- [ ] **Step 4: F6.** Tray on "Rolling to DM" (tell the user). Throw 2 d6 with the tray, read the message from the page queue.
Expected: one `custom` message with `dieType: 'd6'` and 2 values. Set the tray back.
- [ ] **Step 5: Write F1-F6 into `how-it-works.md` and commit** on a new `conditions` branch: `git commit -m "Record how rings, overlays, HP and Hit Dice work on D&D Beyond"`.

If F2 or F5 is impossible for a player, stop and ask the user: that part of the spec can't be built as written.

---

### Task 2: `conditions.mjs`, the condition rules

**Files:**
- Create: `conditions.mjs`, `conditions.test.mjs`

**Interfaces:**
- Produces. State is `{ conditions: { A1: ['prone'] }, rings: { A1: 'yellow' } }` (rings = what the program set).
  - `CONDITIONS` name → ring color: paralyzed, stunned, unconscious, incapacitated, turned → `grey`; blinded → `orange`; restrained, grappled → `blue`; frightened, charmed → `purple`; prone → `yellow`.
  - `ringFor(conds: string[], dead: boolean): string|null`
  - `parseCond(words: string[]): null | { off: boolean, cond: string|null, who: string[] }`
  - `addCond(state, names, cond)`, `clearCond(state, names, cond|null)`, `clearDead(state, names)`: return new state.
  - `attackGroups(names: string[], state): { flat, dis, out }` (arrays of names)
  - `autoFails(names, state, ability: string): string[]`
  - `ringPlan(skeletons: {name, dead}[], state, onMap: {[name]: color|null}): {name, color}[]`
  - `inCircle(p: {x,y}, c: {x,y,r}): boolean`

- [ ] **Step 1: Write the failing tests** in `conditions.test.mjs`:

```js
test('the worst condition picks the ring', () => {
  assert.equal(ringFor(['prone', 'stunned'], false), 'grey');
  assert.equal(ringFor(['charmed', 'prone'], false), 'purple');
  assert.equal(ringFor(['prone'], true), 'red');
  assert.equal(ringFor([], false), null);
});
test('cond words', () => {
  assert.equal(parseCond([]), null);
  assert.deepEqual(parseCond(['prone', 'A1-A5']), { off: false, cond: 'prone', who: ['A1-A5'] });
  assert.deepEqual(parseCond(['Prone', 'failed']), { off: false, cond: 'prone', who: ['failed'] });
  assert.deepEqual(parseCond(['off', 'A3']), { off: true, cond: null, who: ['A3'] });
  assert.deepEqual(parseCond(['off', 'prone']), { off: true, cond: 'prone', who: ['all'] });
  assert.deepEqual(parseCond(['off', 'prone', 'A']), { off: true, cond: 'prone', who: ['A'] });
  assert.throws(() => parseCond(['prone']), /which skeletons/);
  assert.throws(() => parseCond(['poisoned', 'A1']), /can't be poisoned/);
  assert.throws(() => parseCond(['sleepy', 'A1']), /prone/); // the error lists the conditions
});
test('adding and clearing', () => {
  let s = { conditions: {}, rings: {} };
  s = addCond(s, ['A1', 'A2'], 'prone');
  s = addCond(s, ['A1'], 'prone');
  assert.deepEqual(s.conditions, { A1: ['prone'], A2: ['prone'] });
  s = addCond(s, ['A1'], 'blinded');
  assert.deepEqual(clearCond(s, ['A1', 'A2'], 'prone').conditions, { A1: ['blinded'] });
  assert.deepEqual(clearCond(s, ['A1'], null).conditions, { A2: ['prone'] });
  assert.deepEqual(clearDead(s, ['A2']).conditions, { A1: ['prone', 'blinded'] });
});
test('who attacks how', () => {
  const s = { conditions: { A1: ['stunned', 'prone'], A2: ['prone'], A3: ['charmed'], A4: ['frightened'] }, rings: {} };
  assert.deepEqual(attackGroups(['A1', 'A2', 'A3', 'A4', 'A5'], s), { flat: ['A3', 'A5'], dis: ['A2', 'A4'], out: ['A1'] });
});
test('paralyzed, stunned and unconscious fail STR and DEX only', () => {
  const s = { conditions: { A1: ['paralyzed'], A2: ['prone'], A3: ['unconscious'] }, rings: {} };
  assert.deepEqual(autoFails(['A1', 'A2', 'A3'], s, 'dex'), ['A1', 'A3']);
  assert.deepEqual(autoFails(['A1', 'A2', 'A3'], s, 'wis'), []);
});
test('rings change only where needed, and never a hand-set one', () => {
  const s = { conditions: { A1: ['prone'], A3: ['stunned'] }, rings: { A2: 'yellow', A3: 'yellow' } };
  const army = [{ name: 'A1', dead: false }, { name: 'A2', dead: false }, { name: 'A3', dead: false },
    { name: 'A4', dead: false }, { name: 'A5', dead: true }, { name: 'A6', dead: false }, { name: 'A7', dead: false },
    { name: 'A8', dead: false }];
  s.conditions.A8 = ['prone'];
  const onMap = { A1: null, A2: 'yellow', A3: 'yellow', A4: 'green', A5: null, A6: 'red', A8: 'green' }; // A7 not on the map
  assert.deepEqual(ringPlan(army, s, onMap), [
    { name: 'A1', color: 'yellow' }, { name: 'A2', color: null }, { name: 'A3', color: 'grey' },
    { name: 'A5', color: 'red' }, { name: 'A6', color: null }, { name: 'A8', color: 'yellow' }]);
});
test('inside a circle means the center is inside', () => {
  assert.equal(inCircle({ x: 3, y: 4 }, { x: 0, y: 0, r: 5 }), true);
  assert.equal(inCircle({ x: 3, y: 4.01 }, { x: 0, y: 0, r: 5 }), false);
});
```

- [ ] **Step 2: Run** `node --test conditions.test.mjs`. Expected: FAIL, cannot find module `./conditions.mjs`.
- [ ] **Step 3: Implement `conditions.mjs`** with the interfaces above. Ring order is `['red', 'grey', 'orange', 'blue', 'purple', 'yellow']`. Attack disadvantage: prone, restrained, blinded, frightened. Auto-fail: paralyzed, stunned, unconscious, for `str` and `dex`. `parseCond` refuses `poisoned`, `exhaustion` and `exhausted` with "skeletons can't be poisoned or exhausted". `ringPlan` changes a ring when the map's color differs from `ringFor`, except that it never takes off a ring it didn't set: a wanted color (a condition, or red) always goes on; "no ring" is only applied over none, red, or `state.rings[name]`. Skeletons missing from `onMap` are left out.
- [ ] **Step 4: Run** `node --test`. Expected: all pass.
- [ ] **Step 5: Commit** `git add conditions.mjs conditions.test.mjs && git commit -m "Add condition rules"`.

---

### Task 3: `healing.mjs`, the healing rules

**Files:**
- Create: `healing.mjs`, `healing.test.mjs`

**Interfaces:**
- Produces:
  - `bloodied(me: {hp, max}): boolean`
  - `hitDiceToRoll(level: number, used: number): number` (0, 1 or 2)
  - `heals(hp, max, amount): number` (new HP, capped at max)
  - `vitalityTarget(skeletons: {name, hp, max}[], me: {x,y}, spots: {[name]: {x,y}}, square: number): string|null`
- Consumes: `sortArmy` order of the input (the caller passes skeletons sorted).

- [ ] **Step 1: Write the failing tests** in `healing.test.mjs`:

```js
test('Bloodied is half or less, above 0', () => {
  assert.equal(bloodied({ hp: 31, max: 62 }), true);
  assert.equal(bloodied({ hp: 32, max: 62 }), false);
  assert.equal(bloodied({ hp: 0, max: 62 }), false);
});
test('up to 2 Hit Dice', () => {
  assert.equal(hitDiceToRoll(10, 0), 2);
  assert.equal(hitDiceToRoll(10, 9), 1);
  assert.equal(hitDiceToRoll(10, 10), 0);
});
test('healing stops at max', () => {
  assert.equal(heals(55, 62, 10), 62);
  assert.equal(heals(20, 62, 10), 30);
});
test('Undead Vitality picks the most hurt within 60 feet', () => {
  const sk = (name, hp) => ({ name, hp, max: 23 });
  const me = { x: 0, y: 0 }, sq = 1;
  const spots = { A1: { x: 1, y: 0 }, A2: { x: 12, y: 12 }, A3: { x: 13, y: 0 }, A4: { x: 2, y: 2 }, A5: { x: 3, y: 0 } };
  // A2 is 12 squares away diagonally (60 feet); A3 is 65 feet; A5 is dead; A6 is not on the map.
  assert.equal(vitalityTarget([sk('A1', 20), sk('A2', 10), sk('A3', 1), sk('A4', 10), sk('A5', 0), sk('A6', 2)], me, spots, sq), 'A2');
  assert.equal(vitalityTarget([sk('A1', 23)], me, spots, sq), null);
});
```

- [ ] **Step 2: Run** `node --test healing.test.mjs`. Expected: FAIL, cannot find module.
- [ ] **Step 3: Implement `healing.mjs`.** Bloodied: `hp > 0 && hp <= Math.floor(max / 2)`. Distance in squares is `Math.max(|dx|, |dy|) / square`, in range when `<= 12 + 1e-6`. Ties go to the earlier skeleton in the input.
- [ ] **Step 4: Run** `node --test`. Expected: all pass.
- [ ] **Step 5: Commit** `git add healing.mjs healing.test.mjs && git commit -m "Add healing rules"`.

---

### Task 4: `cond`, `rings`, red rings on death, and undo

**Files:**
- Modify: `skel.mjs`, `.gitignore` (add `conditions.json`)

**Interfaces:**
- Consumes: Task 2's functions; F1, F2 from Task 1.
- Produces in `skel.mjs`:
  - `loadConditions()` / `saveConditions(state)` on `conditions.json` (missing file → `{ conditions: {}, rings: {} }`; names not on the sheet dropped on load).
  - `readMap(ownerId)` also returns `rings: {[entityId]: color|null}` for own companions (F1), still filtered in the page.
  - `async syncRings(army, state)`: opens the map, builds `onMap` by name, runs `ringPlan`, sets each ring with `setRing`, updates `state.rings`, saves, and prints `rings: A1 yellow, A3 grey` plus `not on the map: A7` and any failures by name. If the map isn't open, prints `conditions saved; the map isn't open, so rings weren't changed (type rings later)` and returns.
  - `async setRing(map, skeleton, color|null)`: select the token (up to 3 tries), check the name as `dragTo` does, open Ring (F2), press the aria-label button with mouse events, read back.
  - `cond` command (parse with `parseCond`, targets through Task 5's `resolve` once it exists; until then `pick` with `expand`), and `cond` alone lists `prone: A1 A2 / stunned: A3`.
  - `rings` command: `syncRings` over the whole army.
  - Undo entries become `{ skeletons, conditions, self }`; `undo` restores HP, puts back the conditions of those skeletons, restores `self` HP when present (Task 6), then `syncRings`.
  - `changeHp`: skeletons that drop to 0 get `clearDead`, then `syncRings`.

- [ ] **Step 1:** `node --test` and `node --check skel.mjs`. Expected: all pass (no new pure logic here; Task 2 covers it).
- [ ] **Step 2: Implement** the interfaces above.
- [ ] **Step 3: `node --check skel.mjs`.** Expected: no output.
- [ ] **Step 4: Live check** (tell the user rings will change on the map for a minute). On two living skeletons, X and Y: `cond prone X Y` → both yellow; `cond stunned X` → X grey; `cond` lists them; `cond off X` → X no ring; `rings` changes nothing; restart the program and `cond` still lists Y; `cond off prone` → Y no ring. Close the map tab, `cond prone X` → the "rings weren't changed" message; reopen the map, `rings` → X yellow; `cond off X`. Don't kill a skeleton live; death and undo are covered by the Review Focus check below with a stand-in.
Expected: each ring as stated; `conditions.json` ends `{ "conditions": {}, "rings": {} }` or with only rings the program removed.
- [ ] **Step 5: Review Focus 3 with a stand-in:** a scratch script that runs the undo-entry logic on fake skeletons (prone A1 hurt to 0, then undo) and prints the conditions restored. Expected: `A1: ['prone']`.
- [ ] **Step 6: Commit** `git commit -am "Add cond and rings, and red rings on death"` (with `.gitignore`).

---

### Task 5: `circle` targets, condition-aware `hit` and `save`

**Files:**
- Modify: `skel.mjs`

**Interfaces:**
- Consumes: `attackGroups`, `autoFails`, `inCircle`; F3.
- Produces:
  - `async resolve(army, words)`: replaces `expand`; handles `failed`, `passed`, `circle` (the newest visible circle overlay, read with `hidden: false` filtered in the page; size converted with F3; prints `in the circle: A1 A2 ...` first; no circle → `draw a circle on the map first`) then `pick`. Used by `hurt`, `heal`, `save`, `cond`.
  - Plain `hit` (no number): `attackGroups` over living skeletons; rolls `flat` with `HIT[cmd]` and `dis` with disadvantage (with `hita`: `dis` rolls flat), both in one volley (one `newVolley`, two `rollMany` calls, `report` once at the end). Prints `--- new volley --- 40 attack, 8 with disadvantage (prone 5, blinded 3), 6 can't act (stunned 6)`. With nobody able to act: `nobody can attack`.
  - `save str|dex`: `autoFails` skeletons don't roll; they join the results with `{ name, die: null, total: -Infinity, auto: true }` and print as `A3 auto`. `splitSaves` unchanged.

- [ ] **Step 1:** Add to `army.test.mjs`, if `rollSaves`/`splitSaves` change; otherwise none. Run `node --test`. Expected: pass.
- [ ] **Step 2: Implement.**
- [ ] **Step 3: `node --check skel.mjs`.** Expected: no output.
- [ ] **Step 4: Live check, tray on "Rolling to DM" (tell the user).** Ask the user to draw a small circle over 2-4 skeletons. `cond prone X`; `save dex 15 circle` names who's inside and rolls; `cond paralyzed Y`; `save dex 10 Y Z` shows `Y auto`; plain `hit` with 1-2 skeletons conditioned shows the split line (this posts attack rolls; with the tray on DM only the DM sees them). `cond off X`, `cond off Y`. Set the tray back.
Expected: as described; the circle lists only the user's own skeletons.
- [ ] **Step 5: Commit** `git commit -am "Pick skeletons by circle, and let conditions change hit and save"`.

---

### Task 6: `harvest` and `cast`

**Files:**
- Modify: `skel.mjs`

**Interfaces:**
- Consumes: Task 3's functions; F4, F5, F6; `syncRings`, undo entries from Task 4.
- Produces:
  - `readSelf()` also returns `{ hp, max, level, hitDiceUsed }`.
  - `setSelfHp(hp)` and `setHitDiceUsed(n)` (F4, F5), each confirmed by reading the character service back.
  - `throwDice(count, die = 'd20')`: `throwD20s` generalized; `take()` matches the thrown `dieType`.
  - `harvest NAME`: one living skeleton, else `harvest one skeleton, like: harvest A7`. Not Bloodied → `you aren't Bloodied (45 of 62)`. Sets it to 0 (`clearDead`, red ring through `syncRings`), heals by `level`; undo entry with `self`. Prints `A7 destroyed; you heal 10: 28 > 38 of 62`.
  - `cast SLOT [NAME]`: slot 1-9 else `which slot level? like: cast 5`. Life Manipulation: `hitDiceToRoll`, `throwDice(n, 'd6')`, `heals`, `setHitDiceUsed(used + n)`; 0 dice → `no Hit Dice left, so no Life Manipulation`. Undead Vitality: NAME if given, else `vitalityTarget` from the map (F1 positions, Askeletor's token `me`); no map → `the map isn't open; name one: cast 5 A3`; no one hurt in range → `no hurt skeleton within 60 feet`. Heals `slot + level` with `heal`. One line: `Life Manipulation: 4+6+5 = 15, you 28 > 43 of 62, 2 Hit Dice used (6 left)   Undead Vitality: A3 8 > 23`. Not undoable.

- [ ] **Step 1: Run** `node --test` and `node --check skel.mjs`. Expected: pass.
- [ ] **Step 2: Implement.**
- [ ] **Step 3: `node --check skel.mjs`.** Expected: no output.
- [ ] **Step 4: Live check, tray on "Rolling to DM" (tell the user).** Note Askeletor's HP and used Hit Dice first. `harvest A1` at full HP refuses. `cast 5` with a hurt skeleton near Askeletor: dice show, HP and Hit Dice change on the sheet (confirm after a reload). Put Askeletor's HP, Hit Dice and the skeleton's HP back by hand or `helper.py`, as before the test. Don't run `harvest` for real (it destroys a skeleton); check the Bloodied path with a stand-in script on `bloodied` and the undo entry.
Expected: as stated; everything back where it started.
- [ ] **Step 5: Commit** `git commit -am "Add harvest and cast"`.

---

### Task 7: Docs

**Files:**
- Modify: `skel.mjs` (`HELP`), `README.md`, `playbook.md`, `how-it-works.md`, `CLAUDE.md` (Architecture: the two new modules and `conditions.json`)

- [ ] **Step 1:** Add the spec's command lines to `HELP` and `README.md` together; in `playbook.md`, how to run a condition-then-fireball turn and the live-testing cautions; in `CLAUDE.md`, the two modules.
- [ ] **Step 2: Run** `node --test` and `node --check skel.mjs`. Expected: all pass, no output.
- [ ] **Step 3: Commit** `git commit -am "Document conditions, rings and healing"`.
