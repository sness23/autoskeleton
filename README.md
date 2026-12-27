# autoskeleton

## The CLI: `skel.mjs`
Counts hits and adds up damage from your "Skeleton Archers - Volley" rolls. Needs Node 22+, and Chrome running with `--remote-debugging-port=9222` with your character sheet open on the Actions tab.

```
node skel.mjs
```

1. `hit 62` rolls 62 attacks (or press to-hit on the sheet yourself). You get a list, highest to-hit first. DAMAGE ROLLS is a running sum: how many damage rolls to make if that number is the lowest that hits. Crits count twice, for the extra die.
   Use `hita 62` for advantage on all of them, or `hitd 62` for disadvantage.
2. Ask the DM "does a 22 hit?" and read down to find the lowest number that hits.
3. `dmg 13` (if that number is 13) rolls damage for every hit and shows piercing, necrotic and total.

**Zombies:** `slam` rolls the "Zombie Horde - Slam" action once for each living zombie (`slam 10` rolls 10; `slama`, `slamd`). Then `dmg 9` works the same, with 1d8+1 bludgeoning and the necrotic per hit. `dmg` works on whichever volley you rolled last, so finish the skeletons (`hit`, ask, `dmg`), then the zombies. `hit` rolls only skeletons.

`dmg` alone reuses the last number. `13` alone just counts the hits. `new` starts a new volley, `ac` forgets the number, Enter shows the list again, `q` quits. Up and down arrows recall earlier commands (kept in `~/.skel_history`). Ctrl-C stops a volley partway.

### Skeleton HP

The army is the Skeleton and Zombie Extras on your sheet whose names start with a label: A1, A2, B1, Z1, and so on. A name can follow the label, like "A1 Nosk" or "Z1 Glasstaff"; commands always use the label. Other Extras are ignored. `roster.json` holds the names, and `python3 helper.py rename` puts them on the sheet.

```
hp                    show everyone
hurt A1-A5 B2 14      take 14 off each
hurt A 28             the whole A squad (or: all)
hurt A1 14 bld        with a damage type: bludgeoning is doubled for skeletons (28 each), poison does nothing
hurt Z1 14 crit       from a critical hit: no Undead Fortitude save
heal A3 12            give HP back; doesn't raise the dead
undo                  reverse the last hurt or heal
hit                   with no number: one attack per skeleton that can act (see Conditions)
```

When damage drops a zombie to 0, it rolls Undead Fortitude (CON +3 against 5 + the damage) and stays at 1 HP on a success, unless the damage was radiant or a crit.

HP is saved to your D&D Beyond character. An open sheet shows the old numbers until you reload it. `undo` is forgotten when you quit.

### Saving throws

When the DM asks for a save, say which one, the DC, and who:

```
save dex 15 A1-A8      one d20 each from the sheet's dice tray, plus the skeleton's bonus
hurt failed 28         full damage to those who failed
hurt passed 14         half to those who passed, if the spell says so
```

Add `adv` or `dis` at the end for advantage or disadvantage. If the DM doesn't give the DC, leave it out (`save dex A1-A8`), read out the totals, then type `dc 15`. Destroyed skeletons don't roll. `failed` and `passed` mean the last save, until you roll another or quit.

Bonuses: skeletons STR +0, DEX +3, CON +2, INT -2, WIS -1, CHA -3; zombies STR +1, DEX -2, CON +3, INT -4, WIS +0, CHA -3. In the Game Log it shows as one big d20 roll, and who sees it depends on the dice tray's "Rolling to" setting.

### Conditions and rings

```
cond prone A1-A5      give them a condition; their rings change on the map
cond prone failed     only those who failed the last save (or: passed, circle)
cond off A3           clear all of A3's conditions
cond off prone        clear prone from everyone (or: cond off prone A)
cond                  list who has what
rings                 set every ring on the map to match
```

D&D Beyond has nowhere to keep conditions on Extras, so they're kept in `conditions.json` and shown to the table as ring colors:

| Ring | Conditions |
|---|---|
| red | dead |
| grey | paralyzed, stunned, unconscious, incapacitated, turned |
| orange | blinded |
| blue | restrained, grappled |
| purple | frightened, charmed |
| yellow | prone |

With two conditions, the first color in that list shows. A skeleton that drops to 0 loses its conditions and gets a red ring. Skeletons can't be poisoned or exhausted.

Conditions change rolls. Plain `hit` skips grey ones and rolls with disadvantage for prone, restrained, blinded and frightened ones, in the same volley; `hita` cancels that out. `hit 40` with a number ignores conditions. Paralyzed, stunned and unconscious skeletons fail STR and DEX saves without rolling (they show as `auto`).

`circle` works anywhere names do: draw a circle on the map, then `save dex 15 circle` and `hurt failed 28`. It uses the newest circle anyone drew (the DM's spell area works too), and counts a skeleton inside if its token's center is.

The program never takes off a ring it didn't put on, so a ring you set by hand stays while that skeleton is fine. If the map isn't open, conditions still change; type `rings` later. `undo` after a `hurt` that killed one brings back its conditions and ring.

### Healing yourself

```
harvest A7        Harvest Undead: A7 drops to 0, you heal your wizard level; only while Bloodied
cast 5            after casting a 5th-level necromancy spell from a slot
cast 5 A3         the same, healing A3 with Undead Vitality
```

`cast` rolls up to 2 Hit Dice (d6) in the dice tray for Life Manipulation, heals you their total plus the slot level, and marks them used on the sheet. Then Undead Vitality heals the skeleton missing the most HP within 60 feet of your token by slot level + wizard level. It doesn't use a slot: cast the spell on the sheet as usual. `undo` reverses `harvest` but not `cast`.

### Mage Armor and Shield

```
mage            cast Mage Armor on yourself: uses a 1st-level slot, AC +3
shield          cast Shield: uses a 1st-level slot, AC +5
shield off      when your next turn starts
mage off        when Mage Armor ends (8 hours)
shield 2        use a 2nd-level slot instead (works for mage too)
```

Your AC and slots change on the sheet right away. `off` doesn't give the slot back; if you cast by mistake, click the slot box on the Spells tab. Casting this way doesn't appear in the Game Log, so tell the DM.

### Spell builds

```
build              list your saved spell builds, and which one is prepared now
build trap         prepare that build's spells on the sheet, after a long rest
build save trap    remember what's prepared on the sheet now, under a name
```

It comes with seven: `main` (the everyday list), `army`, `poison`, `trap`, `bigby`, `healer` and `blast`. To change one, tick the spells you want on the sheet and `build save` it under the same name. Builds are kept in `builds.json`. Cantrips and always-prepared spells stay as they are. Keep only one sheet tab open: if the page doesn't match what D&D Beyond saved, `build` stops and asks you to reload. If a swap is interrupted, reload the sheet and type the same `build` again.

### Maps VTT

`map A` (or `map all`, `map B1-B5`) puts skeletons on the campaign map as named tokens. It skips destroyed ones and any already there. Your DM has to be hosting a session. Keep the map open in a second Chrome on `--remote-debugging-port=9223` (with its own `--user-data-dir`), so the sheet stays in view in the first one. If there's no map there, the program looks in the sheet's browser. Everyone in the session sees the tokens. New ones line up in a row from the middle of the map.

`move` shifts skeletons by squares, keeping their shape:

```
move C2 up 3             one skeleton
move A left 2 down 1     a whole squad
move A1-A5 D east 4      several at once
move back                undo the last move, guard or form (until you quit)
```

`guard` brings everyone around your own character in rings (8, then 16, then 24). `guard A` or `guard A B` brings only some. Those already in a good place stay put, so if you walk somewhere, type it again. Squads get mixed up; `form NAME` sorts them out. It doesn't know about walls, tents or other tokens.

Directions are up, down, left, right, or north, south, east, west, written out in full. It won't put them on top of your other skeletons or your familiar; then nobody moves. It can't see walls, enemies or other players' tokens, so check the map first. One square is 5 feet.

`form all 5` arranges them in rows of 5 (also the default). The first skeleton stays where it is and the rest fill in to its right and below, so drag A1 where you want the block and run it again. It works for part of the army too, like `form B 10`. It works wherever you've dragged the map, and may lay the page out larger for a moment to reach skeletons that are off screen. It resets the map's zoom, and doesn't avoid walls or other tokens. Keep your hands off the mouse while it runs.

`form save NAME` remembers where everyone is standing, and `form NAME` puts them back. `form keep` is five separate squads inside the walls of Old Owl Well. An arrangement only works on the map it was saved on, and saving the same name again replaces it.

 Players don't see HP on their own tokens; use `hp`.

### Good to know

- Keep the browser zoomed out enough to see the sheet's Actions tab. If the map is in the same browser, zooming in on it zooms the sheet too, and then the dice buttons disappear.
- You can also ask Claude Code, in this folder, to run any of this for you, or to add and remove skeletons. `playbook.md` tells it how.
- If it says a D&D Beyond tab is not answering, that tab has probably crashed. Click on it, reload it if needed, and try again. Skeleton HP is saved on D&D Beyond, so it isn't lost.
- The sheet's custom action rolls +1 to hit and 1d6+6. The program keeps only the dice and applies a skeleton's +5 to hit, 1d6+3 piercing and 5 necrotic. Change these with `--bonus`, `--piercing` and `--necrotic`.
- **`hit` and `dmg` post to the campaign's Game Log**, which shows the sheet's numbers.
- Run the tests with `node --test`.

# Research notes

Goal: a level-10 Necromancer wizard with a horde of skeletons. Their attacks should roll **inside the dndbeyond.com interface**, so the Game Log and the 3D dice show every skeleton rolling.

## Files

- `campaign-notes.md`: where things were left, Nezznar's defenses, and tactics
- `playbook.md`: how Claude runs the army

| File | What's in it |
|------|--------------|
| [existing-tools.md](existing-tools.md) | Chrome extensions, CLIs and other tools that work with D&D Beyond, and which of them are worth extending |
| [how-it-works.md](how-it-works.md) | How the program controls the sheet and hears the rolls. Start here for the technical side |
| [ddb-internals.md](ddb-internals.md) | How those tools hook into D&D Beyond: auth token, message broker, Game Log events |
| [necromancer-rules.md](necromancer-rules.md) | Which Necromancer this is, Animate Dead math, the Skeleton stat block, and a realistic horde size |
| [design-options.md](design-options.md) | Four ways to build it, with a recommendation |

## TL;DR

- **Nothing does this off the shelf.** No extension or CLI rolls a horde of attacks into D&D Beyond. D&D Beyond itself has no "roll N attacks" button, and forum users who ask for one are pointed to the DMG's mob rules.
- **The best base to extend is AboveVTT** (open source, AGPL-3.0). It already hooks D&D Beyond's internal **message broker** (`Symbol.for('@dndbeyond/message-broker-lib')`) and re-dispatches dice messages to the Game Log. That is exactly what we need.
- **Beyond20** (GPL-3.0) is the other well-known open-source extension. It sends D&D Beyond rolls *out* to Roll20, Foundry or Discord, so it's less directly useful here.
- **There is no public D&D Beyond API.** Everything above relies on undocumented internals that can break without notice. The Terms of Service reportedly restrict bots and automated tools, so this is a gray area: keep it personal-use and low-volume.
- **Recommended plan:** a small Chrome MV3 extension of our own (or a fork of AboveVTT's dice code). It adds a "Skeleton Volley" panel to the character sheet, rolls N attacks, and sends them to the Game Log in **batched messages** (for example one message per 10 skeletons) instead of 100 separate ones. A cheaper fallback that needs no extension is to add the Skeleton as an **Extra** on the sheet and have a script click its attack button N times, which uses D&D Beyond's own dice.
- **Horde size (new Arcana Unleashed Necromancer, checked on the live sheet):** create **48 per day**, keep up to **78** under control, and reach about **126** for one day by casting before and after a long rest. See [necromancer-rules.md](necromancer-rules.md).

## Open questions

1. ~~Which Necromancer?~~ ✅ The Arcana Unleashed Necromancer, in campaign Stormsworn.
2. Is your DM using D&D Beyond **Campaigns + Game Log**, or a VTT (Roll20, Foundry, AboveVTT)? This decides where the rolls need to show up.
3. Do you want one Game Log entry per skeleton (looks impressive, spams the log) or batched summaries?
