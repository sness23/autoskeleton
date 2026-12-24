# Damage types for `hurt` Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `hurt TARGETS AMOUNT [TYPE]` doubles bludgeoning and ignores poison for skeletons.

**Architecture:** pure parsing and adjusting in `army.mjs` (tested in `army.test.mjs`); `changeHp` in `skel.mjs` calls it.

**Tech Stack:** Node 22, `node:test`, no dependencies.

**Spec:** `docs/superpowers/specs/2026-12-23-damage-types-design.md`

## Global Constraints

- No dependencies, no build step. `node --test` must stay green.
- A non-type word after the amount is an error; nothing is written.

## Review Focus

- `hurt failed 28 bludgeoning` and `hurt circle 9 poison`: the type must not be read as a target.
- `hurt A1 14` (no type) behaves exactly as before.
- `heal A1 5 fire` is refused.
- An ambiguous short form (`p` matches piercing, poison, psychic) is refused, not guessed.
- Poison writes nothing and leaves `undo` pointing at the previous change.

---

### Task 1: Damage-type logic

**Files:**
- Modify: `army.mjs` (after `heal`)
- Test: `army.test.mjs`

**Interfaces:**
- Produces: `DAMAGE_TYPES` (array of 13 names); `damageType(word: string) -> string | null` (full name, or null if not a type; throws `not a damage type: X` only via `splitDamage`); `splitDamage(words: string[]) -> { words: string[], amount: string, type: string | null }` (throws `not a damage type: WORD` when the word after the amount isn't a type and the last word isn't a number... see test); `skeletonDamage(amount: number, type: string | null) -> { amount: number, note: string }`.

- [ ] **Step 1: Write the failing tests**

```js
test('reads an optional damage type after the amount', () => {
  assert.deepEqual(splitDamage(['A1-A5', '14']), { words: ['A1-A5'], amount: '14', type: null });
  assert.deepEqual(splitDamage(['failed', '28', 'bludgeoning']), { words: ['failed'], amount: '28', type: 'bludgeoning' });
  assert.deepEqual(splitDamage(['A', '9', 'BLU']), { words: ['A'], amount: '9', type: 'bludgeoning' });
  assert.throws(() => splitDamage(['A1', '14', 'bludgening']), /not a damage type: bludgening/);
  assert.throws(() => splitDamage(['A1', '14', 'p']), /not a damage type: p/);
  assert.throws(() => splitDamage(['A1', '14', 'po']), /not a damage type: po/);
  assert.equal(splitDamage(['A1', '14', 'poi']).type, 'poison');
});

test('skeletons take double bludgeoning and no poison', () => {
  assert.deepEqual(skeletonDamage(14, 'bludgeoning'), { amount: 28, note: 'bludgeoning: skeletons take double, 28 each' });
  assert.deepEqual(skeletonDamage(14, 'poison'), { amount: 0, note: 'poison: skeletons are immune, nothing changed' });
  assert.deepEqual(skeletonDamage(14, 'fire'), { amount: 14, note: '' });
  assert.deepEqual(skeletonDamage(14, null), { amount: 14, note: '' });
});
```

- [ ] **Step 2:** `node --test army.test.mjs` → FAIL (not exported).
- [ ] **Step 3:** implement in `army.mjs`. `splitDamage`: if the last word is a whole number, no type; otherwise the last word must resolve through `damageType` (exact name, or a unique prefix of 3+ letters, case ignored) or it throws.
- [ ] **Step 4:** `node --test` → all pass.
- [ ] **Step 5:** commit `Add damage types for skeletons`.

### Task 2: Wire into `hurt`, docs

**Files:** `skel.mjs` (`changeHp`, `HELP`), `README.md`, `playbook.md`, `CLAUDE.md` (army.mjs line).

**Interfaces:** consumes `splitDamage`, `skeletonDamage`.

- [ ] **Step 1:** `changeHp(words, change)`: for `hurt`, `splitDamage(words)` first; for `heal`, a non-number last word errors with `heal takes no damage type`. Resolve targets from `words` returned. If `skeletonDamage` gives amount 0, print the note and return before any write or undo entry. Otherwise print the note (if any) before the HP line and apply the adjusted amount.
- [ ] **Step 2:** HELP line: `hurt A1 14 bludgeoning  add the type: bludgeoning is doubled, poison does nothing`. README usage block and playbook "Enemy damage" line likewise.
- [ ] **Step 3:** `node --check skel.mjs`; `node --test`.
- [ ] **Step 4:** live (no dice): `hurt A1 3 poi` → immune note, no change; `hurt A1 3 blu` → A1 down 6; `undo` → A1 back; `hurt A1 3 bludgening` → error; `heal A1 3 fire` → error.
- [ ] **Step 5:** commit `Let hurt take a damage type`.
