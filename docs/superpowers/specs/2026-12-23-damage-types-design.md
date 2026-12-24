# Damage types for `hurt` (short design)

Approved by the user 2026-12-23.

**Why:** when the DM says "14 bludgeoning", the user has to remember that skeletons take double, and that poison does nothing. The program should do that.

**Goals:** `hurt TARGETS AMOUNT [TYPE]`. Bludgeoning doubles the amount; poison does nothing (immune); any other type, or none, is unchanged. **Non-goals:** zones, round counters, resistances from spells, types on `heal`. **Anti-goal:** a typo silently treated as untyped damage.

**Approaches:** (1) pure logic in `army.mjs` with tests, `skel.mjs` reads the extra word (picked: it matches how HP rules already live in `army.mjs`); (2) parse and adjust inside `skel.mjs` (no tests, `skel.mjs` has none); (3) per-skeleton damage-type data from the sheet (overkill: all skeletons share one stat block).

**Decided:**
- The type is an optional last word after the amount. The 13 types are acid, bludgeoning, cold, fire, force, lightning, necrotic, piercing, poison, psychic, radiant, slashing, thunder.
- A short form works if it is the start of exactly one type and at least 3 letters (`blu`, `bludg`).
- A word in that place that isn't a type is refused with an error; nothing changes.
- Doubling applies to the number typed, so after a save the user types the halved amount (rules order: halve, then double).
- The output says what the type did: "bludgeoning: skeletons take double, 28 each" or "poison: skeletons are immune, nothing changed". Poison makes no undo entry and writes nothing.
- `heal` with a type is refused.

**My calls:** 3-letter minimum for short forms ("fi" is too easy to mistype); immune poison writes nothing rather than a zero-damage write.
