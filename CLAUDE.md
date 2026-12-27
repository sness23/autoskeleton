# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A small personal CLI (`skel.mjs`) that rolls and tallies attacks for a D&D necromancer's skeleton horde by driving the dice buttons on a live D&D Beyond character sheet. Used at the table during real sessions. The owner wants it kept simple: plain Node 22+ (it relies on the built-in `WebSocket`), no dependencies, no build step, no linter.

## Commands

```
node skel.mjs                                        # run; type ? for its commands
printf 'hit 3\ndmg 13\nq\n' | node skel.mjs          # scripted run (REAL rolls, see below)
node --test                                          # all tests
node --test --test-name-pattern='sorted' volley.test.mjs   # one test
node --check skel.mjs                                # syntax check; skel.mjs has no tests
```

Running needs Chrome on `--remote-debugging-port=9222` with the character sheet open on its Actions tab. The map is looked for in a second Chrome on 9223 first (`--map-port`), then on 9222.

**`hit`, `hita`, `hitd` and `dmg` post to the shared campaign Game Log, which other players can see, and can't be undone.** To test without posting, use commands that don't roll (`13`, `ac`, `new`, Enter), or push fake messages into the running program's page queue, `window.__skel<pid>`. `DRAIN` and `take()` show the fields a message needs.

**When the user asks you to run the program, play a turn, or change the army, read `playbook.md` first.** `helper.py` adds and deletes skeletons on the live sheet and removes map tokens (`python3 helper.py` lists its commands). `remove` can't be undone.

## Architecture

- `volley.mjs`: pure game logic (hits, crits, damage split, the to-hit table). Tested by `volley.test.mjs`.
- `army.mjs`: pure HP logic for skeletons and zombies (labels from the first word of a name, target syntax like `A1-A5`, damage and damage types, Undead Fortitude, saves per kind, the grid). Tested by `army.test.mjs`.
- `spells.mjs`: pure logic for the player's own AC spells. Tested by `spells.test.mjs`.
- `builds.mjs`: pure logic for swapping prepared spells; the builds are in `builds.json`. Tested by `builds.test.mjs`.
- `conditions.mjs`: pure logic for conditions and the map ring colors that show them; the state is in `conditions.json` (not committed). Tested by `conditions.test.mjs`.
- `healing.mjs`: pure logic for Harvest Undead, Life Manipulation and Undead Vitality. Tested by `healing.test.mjs`.
- `skel.mjs`: everything else: Chrome DevTools Protocol connection, page scripts, output, command loop.

Rolling and counting are decoupled. Commands only press buttons in the page; results come back through a separate 250 ms poll of D&D Beyond's message broker, which the page script subscribes to. So rolls the user makes by hand are counted exactly like ones the CLI makes, and `clickMany` waits for its results to show up in `volley`.

Things that aren't obvious from one file:

- **Sheet bonuses are deliberately discarded.** The custom action "Skeleton Archers - Volley" can't be given a skeleton's real bonuses on D&D Beyond, so the code recovers the die as `total - constant` and applies `SKELETON` from `volley.mjs`. The Game Log therefore shows different totals from the CLI.
- **Crits are extra damage rolls.** Needed damage rolls = hits + crits; the first `hits` rolls count in full and the next `crits` add only their die. Necrotic is flat per hit and never doubled.
- **The AC is usually unknown.** The table exists so the player can ask the DM "does a 22 hit?" and read down to the lowest number that hits; that number is the argument to `dmg`.
- **Volley boundaries:** a to-hit roll after any damage roll starts a new volley, and so do the `hit` commands.
- `necrotic` in `SKELETON` is the character's INT modifier, so it changes when the character does.

- **Skeletons live on D&D Beyond, not locally.** They are the Extras whose names look like `A1`; there is no local state file for them. (`layouts.json` holds only saved map arrangements for `form NAME`.) `hurt` and `heal` write to the real character (`undo` reverses them), through the page's login rather than by pressing buttons. The familiar is an unlabelled Extra and must stay untouched.

- **Never reveal hidden map contents.** The Maps page's React state includes tokens the DM has hidden. The user is a player. Filter to their own character and companions inside the page (`readMap`), and don't dump that state while debugging.

### D&D Beyond page behaviour

There is no public API; all of this was found by probing the live page and can break with any site update.

- Broker: `window[Symbol.for('@dndbeyond/message-broker-lib')]`. A sheet whose broker has no `gameId` isn't linked to the campaign log, so `findSheet` skips it; reloading the sheet usually fixes it.
- Dice buttons roll on `pointerdown` with `pointerType: 'mouse'`. A plain `.click()` does nothing.
- Advantage and disadvantage come from the to-hit button's `contextmenu` menu, which resets to flat each time it opens.
- After the first press of a batch, the CLI checks that a roll of the right kind arrived and stops if not. Keep that guard, so a site change can't cause dozens of bad presses.

## Docs

`campaign-notes.md` is where the story and the army were left; update it after a session. `playbook.md` is how Claude runs things for the user, and what has gone wrong before; add to it when you learn something. `README.md` starts with the usage guide; keep it in sync with `HELP` in `skel.mjs`. The rest of it, plus `design-options.md` and `existing-tools.md`, is research from before the CLI was written: the Chrome extension they recommend was not built. `how-it-works.md` is the current technical reference for the page scripting, message format and Extras; update it when those change. `ddb-internals.md` is the earlier research behind it. `necromancer-rules.md` has the character's features, horde-size math and skeleton stats. `animate-dead.md` has the per-slot tables for Animate Dead (new and maintenance).
