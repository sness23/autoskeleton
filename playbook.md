# Playbook: how Claude runs the skeleton army

For future Claude sessions. The user plays Nezznar (Wizard 10, Necromancer) in the Stormsworn campaign. They often run `skel.mjs` themselves, and sometimes like Claude to run it for them, so both must keep working. They love watching the real dice roll in the browser.

Read `CLAUDE.md` first, then this. `campaign-notes.md` says where the story and the army were left. `how-it-works.md` has the technical details and `necromancer-rules.md` has the horde math.

## Before anything

```
python3 helper.py status        # are the sheet and map tabs answering?
printf 'hp\nq\n' | node skel.mjs    # who is standing
```

- The user's setup since 2026-12-15: the character sheet in Chrome on port 9222, the map in a second Chrome on 9223, both signed in as the player. Use the map on 9223 and leave the sheet in front on 9222. Both programs do this by themselves. Any sheet tabs on 9223 are ignored.
- The map only loads while someone hosts the session (the user may do it from another browser). A "Disconnection" page means nobody is.
- Ask the user to leave the mouse and browser zoom alone while a map job runs.

## Running a fight for the user

`skel.mjs` forgets the attack when it closes, so the attack and its damage must happen in **one run**. If the AC is known:

```
printf 'hit\ndmg 13\nq\n' | node skel.mjs
```

If it isn't, the user needs the table first to ask the DM "does a 15 hit?". Keep one process open between the two commands:

```
mkfifo /path/in/scratchpad/in
(tail -f /path/in/scratchpad/in | node skel.mjs > /path/in/scratchpad/out 2>&1) &
echo hit > /path/in/scratchpad/in        # wait for "Type dmg", show the table, ask for the number
echo 'dmg 13' > /path/in/scratchpad/in   # wait for TOTAL
echo q > /path/in/scratchpad/in
```

- **A condition, then an area spell:** `save wis 15 A B`, `cond frightened failed`; later `save dex 15 circle` (the user or DM draws the circle), `hurt failed 28`, `hurt passed 14`. Rings change on the map, so others see them; tell the user before testing `cond` or `rings`.
- **`cast` rolls Hit Dice in the shared dice tray and changes Nezznar's HP and Hit Dice.** Test it with the tray on "Rolling to DM", and put HP and Hit Dice back after (`HIT_POINTS_SET`, and `SHORT_REST` with `classHitDiceUsed`; see how-it-works.md). Never test `harvest` for real: it destroys a skeleton.
- **Rolls are real and shared.** Roll only when the user asks for that roll. To test a dice change, the user is fine with test rolls: set the dice tray to "Rolling to DM" first, tell them, and set it back to everyone after.
- Report hits, crits, piercing, necrotic and the total. Piercing and necrotic separately, because monsters resist them separately.
- Check the attack count equals the number standing. It once showed 89 for 62, because the page announces each roll twice.
- Saving throws: `save dex 15 A1-A8`, then `hurt failed 28` and `hurt passed 14` **in the same run**, because the program forgets who failed when it closes. If the damage isn't known yet, keep the process open as above.
- The user's own defenses: `mage` and `shield` use a real spell slot and change AC on the sheet. `shield off` when their next turn starts. After testing, put the slots back: `helper.py self` shows AC and slots, `helper.py slots 1=0` sets how many 1st-level slots are used. Check `self` first, because the user may have cast something themselves.
- Enemy damage: `hurt A1-A5 14`, with the type when the DM says it: `hurt A1-A5 14 bludgeoning` (or `bld`) takes 28 each, `poison` changes nothing. After a save, type the halved amount; the program doubles that. Mistakes: `undo`.
- With Faerie Fire or other advantage, `hita`.
- **Zombies:** `slam` (`slama`, `slamd`) rolls one Slam per living zombie; `dmg N` then uses zombie numbers. One volley is open at a time, so do the skeletons first (`hit`, table, `dmg`), then the zombies (`slam`, table, `dmg`). Grapple and shove aren't rolled: the target saves against DC 11.
- **Names:** Extras are named "A1 Nosk" from `roster.json`; commands use the label. Check renames with `python3 helper.py rename --dry` before `rename`.

## Changing the army

| Job | Command |
|---|---|
| Add skeletons | `python3 helper.py add E9 E10` |
| Add zombies | `python3 helper.py add --zombie Z1 Z2` (Max HP 25) |
| Name them from the roster | `python3 helper.py rename --dry`, then `python3 helper.py rename` |
| Put them on the map | `map E9-E10` in `skel.mjs` |
| Move some of them | `move C2 up 3`, `move A left 2 down 1`, `move back` in `skel.mjs` |
| Surround the user's character | `guard`, or `guard A` for one squad, in `skel.mjs` |
| Line everyone up | `form all 6` in `skel.mjs` |
| Save or restore an arrangement | `form save NAME`, `form NAME` in `skel.mjs` (`form keep` is the squads inside Old Owl Well) |
| Take tokens off the map | `python3 helper.py unmap E9 E10` |
| Delete from the sheet | `python3 helper.py remove E9 E10` (after `unmap`) |
| Swap prepared spells after a long rest | `build` lists them, `build NAME`, `build save NAME` in `skel.mjs` |
| See prepared spells | `python3 helper.py spells` |
| Move them to exact squares | `python3 helper.py grid FILE`, then `python3 helper.py place C2=2,-10 C5=2,-1` |
| Look at a tab | `python3 helper.py shot sheet FILE` or `shot map FILE` |

- `helper.py` takes labels one by one, not ranges. Add in groups of ten and check `hp` after each.
- Max HP is 23 (13 + INT modifier + half the wizard level). When the character levels up, use `--hp` and update `necromancer-rules.md`.
- **`remove` can't be undone.** Get the user's clear yes for the exact labels, and do one first. Adding them again gives fresh skeletons at full HP.
- After `map`, run `form`: new tokens land in a row from the middle of the view.

On 2026-12-15 the army was 48, A1 to E8 (one day's casting), in rows of 6. Check `hp` for the truth.

### Arranging them around scenery

To place squads by hand-picked squares: run `helper.py grid FILE` and look at the picture, which has each square's column and row drawn on it. Choose clear squares by eye, then `helper.py place A1=-5,-3 A2=-4,-3 ...`. Take another picture to check, and finish with `form save NAME`. (`place` was copied from a script that worked, but the map closed before its first real move: try it on one skeleton first, then delete this note.) `place` has no undo, so save first if the user may want the old arrangement. The numbers count from the middle of the map and go down the page. Choose spots only from what the picture shows, never from hidden map data. Groups 8 or more squares apart can't share a Fireball.

### Positioning them during a game

Take a picture first (`helper.py grid FILE`), count squares from what it shows, then use `move` or `place`. Take another picture after and tell the user what is newly visible. `move` doesn't know about walls, enemies or other players, so that check is yours. `move back` only works in the same run. If `move` or `form` stops because something else is on a square, don't guess what it is or look it up: it may be a token the DM has hidden. Say only that the move stopped.

The user gives orders in plain words ("send squad C around the tower"). Say what is visible, where everyone went, what it would cost in real turns (30 feet a turn, 60 with Dash), and whether they are still within 60 feet of Nezznar, which orders and the +5 necrotic need. The fog doesn't lift when a skeleton walks in; the DM clears it. Under fog, a player can't click tokens outside the cleared area, so `guard`, `move`, `form` and `helper.py unmap` can't reach them. New tokens land at the view's center, then in a row eastward one square apart; `map` centers the view on Nezznar first, so they land beside him. A big batch can run past the cleared area: place fewer at a time, or ask the DM to clear more. Tested 2026-12-26. Don't spoil a published adventure you recognize.

## Rules that matter

- **Never reveal what the DM has hidden.** The map page's data includes hidden tokens. Use the filtered readers (`readMap` in `skel.mjs`, which `helper.py` reuses) and never print the rest.
- **Leave the familiar alone.** It is the Extra called "Skeleton", with no label.
- Other players have Extras and tokens too. Every move or delete checks the name first; keep those checks.
- When a check stops the program, find out why. Don't loosen the check.

## Things that went wrong, and why

| What happened | Cause |
|---|---|
| Program hung with no output | The sheet tab had crashed in the background. Bringing it to the front reloads it |
| No Actions or Extras tab | Browser zoomed in. Within one browser, the sheet and the map share a zoom, and a zoomed-in sheet becomes a tablet layout. `helper.py` handles it; for `hit` and `dmg`, the user must zoom out |
| `form` clicked the wrong place | The map had been panned. Fixed: it now measures where the map is |
| Two new tokens on one square | The site does that sometimes. `form` separates them |
| A map job took a minute per step | Reading every item the canvas draws. Read only the first |
| Click missed a token | The zoom or view changed during the job. Run it again |
| A token's target looked blocked | Its own pop-up menu was covering it. The menu goes away when the drag starts |
| AC or slots changed during a test | The user was changing the sheet at the same time. Ask before hunting for a bug |
| "the tab or its browser was closed" | The second Chrome on 9223 was closed. Ask the user to open it and the map again |
| Select tool turned itself off | Its button is a toggle |
| Sheet showed a different number of prepared spells from the character data | The user had the sheet open in two tabs, and one saved over the other. Ask them to keep one tab and reload |
