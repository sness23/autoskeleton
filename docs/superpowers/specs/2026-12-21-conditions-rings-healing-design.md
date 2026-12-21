# Conditions, rings and healing

Design for a project. 2026-12-21. Research behind it: `scenarios-research.md`.

## Why

In the next campaign (horror, undead, cold) the DM will throw conditions and area damage at the 48-skeleton horde: a Fear spell frightens half of them, then a fireball hits a cluster. The user needs to say "these ones are prone", have that change how they attack and save, and have everyone at the table see it. They also want Askeletor's two self-heals (Harvest Undead, Life Manipulation with Undead Vitality) to be one command each, since the sheet shows them as text only.

The user plays the program themselves and also has Claude run it, so every command must work typed by either.

## Goals

1. **Conditions on any set of skeletons**, picked the usual ways (`A1-A5`, `A`, `all`, `failed`, `passed`) and by a circle drawn on the map.
2. **Ring colors on the map follow the conditions**, set by the program, so the other players see them (user's decision).
3. **Conditions change rolls**: plain `hit` skips skeletons that can't act and gives disadvantage to those that must; `save` auto-fails Strength and Dexterity saves where the rules say so.
4. **Dead skeletons get a red ring** automatically (red already means dead at this table).
5. `harvest A7` and `cast 5` for the self-heals.

## Non-goals (for now)

- Damage types (bludgeoning doubled, poison ignored), zones that hurt every round, round counters and conditions that end by themselves. Clear them by hand.
- Conditions that help attackers against the skeletons (advantage on attacks against prone ones). That's the DM's side.
- Cones, lines and typed shapes (`circle 4 at 2,-3`). Only a circle drawn on the map, and typed names.

## Anti-goals

- **Revealing anything the DM hid.** The map's store holds hidden tokens and overlays. Read only the user's own companions and character, and only overlays with `hidden: false`, filtered inside the page. Never print or log the raw state.
- **Bypassing D&D Beyond's permissions.** Players can't set conditions on companion tokens; we don't try. Rings are allowed to players.
- **Touching the familiar** (the unlabeled "Skeleton" Extra). Only Extras with names like `A1`.
- **A ring that silently disagrees with the file.** If a ring can't be set, say which.

## Approaches

- **A. Extend `skel.mjs`, keep conditions in a local file (picked).** Same program, same targets, works mid-fight. D&D Beyond has no field for conditions on Extras, so a local file is the only place.
- B. Keep conditions only as ring colors on the map. No file, but two conditions can't share one ring, and it breaks with no map open.
- C. A separate tool. Needs a second terminal at the table.

## Conditions and rings (user approved)

| Ring | Conditions | Effect in the program |
|---|---|---|
| Red | dead (0 HP) | not a condition; set from HP |
| Grey | paralyzed, stunned, unconscious, incapacitated, turned | skipped by plain `hit`; paralyzed, stunned and unconscious fail STR and DEX saves |
| Orange | blinded | disadvantage on attacks |
| Blue | restrained, grappled | restrained: disadvantage on attacks |
| Purple | frightened, charmed | frightened: disadvantage on attacks |
| Yellow | prone | disadvantage on attacks |
| none | fine | |

With several conditions, the ring shows the first in this order: red, grey, orange, blue, purple, yellow.

Skeletons can't be poisoned or exhausted: `cond poisoned A1` refuses and says why.

## Commands

```
cond prone A1-A5         add a condition; rings change
cond prone failed        only the ones who failed the last save
cond prone circle        the living skeletons inside the circle on the map
cond off A3              clear all of A3's conditions
cond off prone           clear prone from everyone (or: cond off prone A)
cond                     list who has what
rings                    set every ring on the map to what it should be
harvest A7               Harvest Undead
cast 5                   Life Manipulation and Undead Vitality, after a 5th-level necromancy spell
```

`circle` also works anywhere targets go: `save dex 15 circle`, `hurt circle 20`.

## Behaviour

**Storage.** `conditions.json` next to `layouts.json`, keyed by skeleton name: `{ "A1": ["prone"], ... }`. Not committed (it's game state). Names that no longer exist on the sheet are dropped when read.

**Rings.** Set through the token's menu on the Maps page (Ring → color, or "Remove the color ring"), with real mouse events from the DevTools Protocol. A plain `.click()` does nothing, and selecting a token can take up to 3 tries. Only the skeletons whose ring should change are touched. The command waits until the rings are done, printing progress, so a ring change never collides with `move` or `form` on the same tab. *(My call: simpler, and every failure shows as it happens.)* The program remembers the ring it set on each skeleton in `conditions.json`; It never takes off a ring it didn't set, so a ring the user put on by hand for another reason stays while that skeleton is fine; a condition or death still replaces it. *(My call.)* If the map isn't open, the conditions still change and the program says the rings weren't updated; `rings` fixes them later. A skeleton not on the map is skipped and named.

**Death.** When `hurt` or `harvest` drops a skeleton to 0, its conditions are cleared and its ring turns red. When `rings` finds a red-ringed skeleton above 0 HP (raised again with Animate Dead, edited on the sheet), it takes the ring off.

**Plain `hit`.** Rolls one attack for each living skeleton that can act, split in two: flat, and with disadvantage for prone, restrained, blinded and frightened ones. Both halves count as one volley. It says how many were skipped and why, like `hit 40 (6 grey skipped), 8 with disadvantage (prone)`. `hit 62`, `hita` and `hitd` with a number stay as they are: the user gave the count. `hita` with no number gives advantage to the healthy ones and a flat roll to those with disadvantage (they cancel).

**`save`.** Paralyzed, stunned and unconscious skeletons don't roll STR or DEX saves; they're listed as failed. Everything else is unchanged; `failed` and `passed` include them.

**The circle.** Visible circle overlays (`hidden: false`), whoever drew them: a circle the DM drew for their own spell is exactly the area wanted. If there's more than one, use the one drawn last. The program names who is inside before acting. *(My call: the store may not say who drew a circle, and the DM's area is useful.)* A skeleton is inside if its token's center is inside the circle. Whether `size` is the radius or the diameter must be measured first (draw a circle of a known size; see the overlay test in `scenarios-research.md`).

**`harvest A7`.** Reads Askeletor's HP from the sheet. Refuses unless Askeletor is Bloodied: above 0 and at most half of max (31 of 62). Refuses if A7 is already dead. Sets A7 to 0 (red ring, conditions cleared) and heals Askeletor by the wizard level (10), not past max. Undo with `undo`.

**`cast 5`** (slot level 1-9). For after Askeletor casts a necromancy spell from a slot; the spell itself is cast on the sheet as usual, so this doesn't use a slot.
- **Life Manipulation:** rolls 2 d6 Hit Dice in the sheet's dice tray (visible in the Game Log, like saves), heals Askeletor the total plus the slot level, not past max, and marks those Hit Dice used on the sheet. With only 1 unused, it rolls 1; with none, it skips this part and says so.
- **Undead Vitality:** heals the living skeleton missing the most HP within 60 feet of Askeletor's token by slot level + wizard level (15 at 5th). Ties go to the first by name. With no map, it says so and asks for a name: `cast 5 A3` names the skeleton instead.
- Prints both results on one line.

**`undo`.** Reverses the last `hurt`, `heal` or `harvest`: skeleton HP, Askeletor's HP for `harvest`, and the conditions a skeleton lost when it died; its ring follows. `cond` isn't undoable (`cond off` reverses it), and neither is `cast`, since its roll is already in the Game Log; fix that one on the sheet. *(My call: keeps undo small, and these are the cases where a typo costs the most.)*

## Constraints

- Plain Node 22+, no dependencies, no build step. Pure logic in its own module with `node --test` tests, like `army.mjs` and `builds.mjs`; `skel.mjs` holds the page scripts.
- Keep the existing name checks before moves and deletes, and the guard that stops a batch of presses if the first one doesn't produce the right roll.
- Test rolls go to the shared Game Log. When testing live, set the dice tray to "Rolling to DM" first, tell the user, and set it back after.
- Update `HELP` and `README.md` together, and `how-it-works.md` and `playbook.md` with what's learned about rings and Hit Dice.

## Left to the builder

- Spikes needed before the plan's code: how to set used Hit Dice on the sheet (`classes[].hitDiceUsed`; find the Redux action), how to set Askeletor's HP, how to find the user's own character token on the map, and the overlay `size` question.
- How to find which overlays the user drew, if the store says.
- Ring setting speed: one token at a time, paced from Node (background tabs throttle page timers).
