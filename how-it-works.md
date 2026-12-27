# How it talks to D&D Beyond

D&D Beyond has no public API. Everything here works by remote-controlling a Chrome window where you are already logged in: pressing the same buttons you would, and listening to the messages the page receives. It was worked out by inspecting the live site in December 2026, so any site update can break it.

```
 you type "hit 62"
        |
   skel.mjs  (Node, in your terminal)
        |  WebSocket to localhost:9222, Chrome DevTools Protocol
        v
   Chrome tab: your character sheet
        |  1. press the dice button          ^  3. roll result arrives
        v                                    |
   D&D Beyond's own page code  <-->  Game Log service (wss://game-log-api-live.dndbeyond.com/v1)
           2. rolls, animates, posts
```

## 1. Connecting to Chrome

Chrome started with `--remote-debugging-port=9222` accepts commands from programs on the same computer. This is the Chrome DevTools Protocol (CDP), the same thing the F12 developer tools use.

1. `GET http://localhost:9222/json/list` returns every open tab, each with a `webSocketDebuggerUrl`.
2. `findSheet()` picks a tab whose URL is `dndbeyond.com/characters/<id>` and whose page is linked to a campaign.
3. It opens a WebSocket to that tab and sends JSON commands. Only two are used:
   - `Runtime.evaluate` runs JavaScript inside the page and returns the result.
   - `Page.bringToFront` shows the tab, since hidden tabs may not finish dice rolls.

`skel.mjs` never sees your password or cookies. The page is already logged in, and it does the talking.

**Security:** while that port is open, any program on your computer can control that Chrome, including every site it's logged in to. Use a separate Chrome profile just for D&D, and close it when you're done.

## 2. Pressing the dice buttons

The page script finds the attack row (`.ddbc-combat-attack`) containing the action's name. In that row, the first `button.integrated-dice__container` is to-hit and the second is damage.

- **Normal roll:** send the button a `pointerdown` event with `pointerType: 'mouse'`. The site rolls on press, so a scripted `.click()` does nothing.
- **Advantage or disadvantage:** send `contextmenu` (a right-click), pick the option in the menu, and press its Roll button. The menu resets to flat each time it opens, so the choice can't carry over.

D&D Beyond makes the roll. The program never generates or edits a die result.

After the first press, the program waits for a roll of the right kind to appear, and stops if none does. Then it presses the rest, about 200 ms apart.

## 3. Hearing the results

The page has an internal message broker that carries the Game Log:

```js
const mb = window[Symbol.for('@dndbeyond/message-broker-lib')];
mb.subscribe(message => { /* every Game Log message */ });
```

The program subscribes once per page load and puts messages in a queue on the page. It empties the queue every 250 ms. It keeps a message only if it is:

- a finished roll (`eventType: 'dice/roll/fulfilled'`)
- from your user
- for the watched action
- newer than when the program started, and not already counted

Because it listens to the log and not to its own presses, rolls you make by hand are counted the same way.

A to-hit message, trimmed to the parts that matter:

```json
{
  "id": "<uuid>",
  "dateTime": "1797316363827",
  "gameId": "<campaign id>",
  "userId": "<user id>",
  "eventType": "dice/roll/fulfilled",
  "data": {
    "action": "Skeleton Archers - Volley",
    "rolls": [{
      "rollType": "to hit",
      "rollKind": "",
      "result": { "constant": 1, "values": [9], "total": 10, "text": "9+1" }
    }]
  }
}
```

`rollType` is `to hit` or `damage`. `rollKind` is `advantage`, `disadvantage`, or empty for a flat roll; with advantage, `values` holds both dice.

If a sheet's broker has no `gameId`, it isn't linked to the campaign and its rolls stay off the shared log. Reloading the sheet usually fixes that.

## 4. Turning rolls into hits and damage

This part is ordinary arithmetic in `volley.mjs`, with no D&D Beyond involved. The sheet's bonuses are wrong for a skeleton, so the program recovers the die as `total - constant` and adds the skeleton's own bonuses. That's why the Game Log and the program show different totals.

Two custom actions are watched: "Skeleton Archers - Volley" (`--action`) and "Zombie Horde - Slam" (`--slam-action`). Each roll is tagged with its unit by the message's `action` name. One volley is open at a time and knows its unit: a roll of the other unit starts a new volley, and `dmg` uses that unit's numbers (`SKELETON` or `ZOMBIE`; the slam's die is a d8).

## 5. Skeleton HP

`hp`, `hurt`, `heal` and `undo` don't press buttons. They run the same web requests the sheet makes, from inside the page:

1. `POST https://auth-service.dndbeyond.com/v1/cobalt-token` uses the page's login to get a short-lived token. It stays in the page and is never returned to the program.
2. `GET https://character-service.dndbeyond.com/character/v5/character/<id>` returns the Extras under `creatures`. The program keeps those whose name starts with a label (`A1`, or `A1 Nosk`) and whose `definition.name` is a Skeleton or Zombie. Inside the program `name` is the label and `full` is the sheet's name; map tokens are matched by the label at the start of their name, so they work before and after renaming. Max HP is the `characterValues` entry with `typeId` 43 and the creature's id as `valueId`, or else the creature's `definition.averageHitPoints`.
3. `PUT https://character-service.dndbeyond.com/character/v5/creature/hp` saves one skeleton:
   ```json
   {"characterId": 1, "id": 2, "removedHitPoints": 5, "temporaryHitPoints": 0}
   ```

HP is stored as the amount removed, not the amount left. Every change starts from a fresh read, because HP can also be edited on the sheet.

After a save, D&D Beyond sends a `character-sheet/character-update/fulfilled` message through the broker, but the open sheet doesn't redraw. Reload it to see the new HP. Editing a skeleton by hand on a sheet that hasn't been reloaded would save over the newer number.

**Repeated messages:** the page sometimes announces each roll twice, with different message ids but the same `data.rollId` and the same result. `take()` counts each `rollId` once.

**Saving throws (`save`):** the sheet's dice tray (`.dice-rolling-panel`) throws many dice as one roll. `THROW` presses its `d20` button once per die, checks `data-quantity`, and presses `diceRollButton`. The result is one message with `action: 'custom'` and every die in `rolls[0].result.values`, which go to the skeletons in label order. Up to 48 dice were tested, so bigger saves use several throws. The tray remembers its "Rolling to" setting (everyone, or the DM only), and the program leaves it as it is.

**Mage Armor and Shield (`mage`, `shield`):** `STORE` finds the sheet's Redux store through React, then sends the same actions as the sheet's own buttons, so the page updates live and saves by itself. `character.SPELL_LEVEL_SPELL_SLOTS_SET` with `{ level1: 2 }` sets how many slots are used. `character.VALUE_SET` with `typeId` 3 is AC's "Additional Misc Bonus"; its note (`Mage Armor + Shield`) is how the program knows which spells are on, and null clears it. Each action needs `meta.commit.type` (the same name plus `_COMMIT`). The number of slots you have comes from the class's `spellRules.levelSpellSlots`, because `spellSlots[].available` is always 0.

**Spell builds (`build`):** the same `STORE` route. `character.SPELL_PREPARED_SET` takes `{ spellId, characterClassId, entityTypeId, id, prepared }`: `spellId` is the spell's `definition.id`, `id` and `entityTypeId` are the spellbook entry's own, and `characterClassId` is on its `classSpells` group. The page changes before the save finishes, and doesn't hear about changes made elsewhere, so `readBook` reads the saved character from the character service and compares the two. The limit is the class's `spellRules.levelPreparedSpellMaxes`; the page doesn't enforce it. Pause between changes from Node, not with timers in the page: Chrome slows those down in a hidden tab, and a swap timed out halfway.

## 6. Maps tokens

`map` and `form` work in the `dndbeyond.com/games/<campaign id>` tab, looked for on port 9223 and then 9222, which only shows a map while the DM is hosting.

- **Placing:** it opens the Token Browser's Companions tab (`data-testid="token-browser-companions-tab"`), finds the row with the skeleton's name and the character's name, and presses its `token-browser-item-add-button`. The site picks the square.
- **Avoiding duplicates:** the map is a canvas, so there are no token elements to look at. The program reads the tokens from the page's React state instead, where a skeleton's token has `type: 'COMPANION'`, the Extra's id as `entityId`, and an `ownerCharacterId`. It checks again after each press, and stops if the token didn't appear.

- **Moving (`form`):** it presses Reset Zoom (which doesn't undo panning) and finds where the map is on screen, then drags tokens with `Input.dispatchMouseEvent`. The page doesn't expose its camera, so `VIEW` watches the canvas's WebGL calls during one redraw and reads the position of the first thing drawn, the map background. It must look at only that one: reading every draw took 54 seconds. The map redraws only when something changes, so `VIEW` switches the select tool off and on; that button is a toggle. If a token or its new spot is off screen, `Emulation.setDeviceMetricsOverride` makes the page larger until the program disconnects from the tab. One square is the map's `tokenScale` times 10. Before each drag it clicks the token and checks the name in its menu, so it can't move someone else's, and afterwards it checks where the token landed. Any surprise stops it.

**That state includes tokens the DM has hidden from players.** The page script returns only the character's own companions. Never print or save the rest: it spoils the game.

## 7. Conditions, rings and healing

- **Conditions** are kept in `conditions.json` (not committed): `{ conditions: { A1: ['prone'] }, rings: { A1: 'yellow' } }`. `rings` are the colors the program set, so it never removes one the user set by hand. Players can't set conditions on companion tokens (the menu item is disabled), and the program doesn't try.
- **Rings:** a token's color is `borderColor` on its entity in the map's React state (`readMap` returns it per own companion). To set one: click the token (up to 3 tries), check the name in its menu, `.click()` the menu's "Ring" button, then press the button labelled `Add a {color} ring to the token` or `Remove the color ring from the token` with real mouse events (`.click()` does nothing there), and press Escape. Colors: pink, red, orange, yellow, green, blue, purple, parchment, white, grey, black.
- **Circles:** the map's Redux store (the one whose state has `game` and `client`) is found by walking React's props and hooks, and kept as `window.__skelMapStore`. `game.overlays` is `{ ids, entities }`; a circle has `id`, `type`, `position`, `rotation`, `size`, `color`, `hidden`, `pattern`, `locked` and `zPosition`, and nothing says who drew it. `size` is the radius in map units (measured against a screenshot, 2026-12-21). The program takes the last circle in `ids` with `hidden: false`, filtered in the page.
- **Nezznar's HP:** `send('HIT_POINTS_SET', { removedHitPoints, temporaryHitPoints })`. Max HP is only worked out by the page; the program reads it from `.ct-quick-info__health`.
- **Hit Dice:** the only action that sets `classes[].hitDiceUsed` is the Short Rest: `store.dispatch({ type: 'character.SHORT_REST', payload: { classHitDiceUsed: { [classId]: n }, resetMaxHpModifier: false }, meta: {} })`. It also resets anything with `limitedUse.resetType === 1` (short rest; 2 is long rest), so `cast` refuses to mark Hit Dice if any such use is spent. Nezznar has none today.
- **d6 throws:** the dice tray's `d6` button works like `d20`; the result is one `custom` message whose `diceNotation.set[0].dieType` is `'d6'`. The tray's "Rolling to" buttons are `diceRollToSelfButton` (DM) and `diceRollToEveryoneButton`, the active one has a `rollToActive` class, and the tray closes after a roll.

## What Claude does from the chat

Claude Code uses the same debug port, mostly through `helper.py` (Python, needs the `websocket-client` package). `playbook.md` says how and when. It does things `skel.mjs` doesn't:

- **Read the rest of the character**, with the same token and character request as above: ability scores, feats, features and custom actions.
- **Taken screenshots** of the tab with `Page.captureScreenshot`.
- **Added, named and deleted Extras**, by working the sheet's own controls (below).
- **Removed map tokens**, by clicking each one, checking its name and pressing Delete.
- **Added a custom action** (Putrid Spirit - Rotting Claw), through the page's login (below).

### Adding a custom action

The sheet's own code calls `character-service.dndbeyond.com/character/v5/custom/action`: POST creates, PUT updates, DELETE removes. Use the cobalt token from section 5.

1. `POST custom/action` with `{ characterId, name, actionType: 1 }`. The reply's `data.id` is the new action.
2. `PUT custom/action` with the whole action object from the character data, plus `characterId`, and the fields filled in. For an attack: `statId` (4 is INT), `isProficient`, `rangeId` (1 melee, 2 ranged), `range`, `diceCount`, `diceType`, `fixedValue`, `damageTypeId` (2 piercing, 3 slashing), `displayAsAttack: true`.
3. Reload the sheet and read the `.ddbc-combat-attack` row. **The sheet adds the stat modifier to the damage on top of `fixedValue`**, so for 1d6 + 8 with INT +5, `fixedValue` is 3.

`skel.mjs` counts rolls from two action names, `--action` (default "Skeleton Archers - Volley") and `--slam-action` (default "Zombie Horde - Slam"), so other custom actions don't get mixed into volleys.

### Renaming an Extra

The sheet's code saves a creature's details with `PUT character-service.dndbeyond.com/character/v5/creature`. Its Redux action is `character.CREATURE_DATA_SET` with payload `{ id, properties }` (found 2026-12-26 in the sheet's scripts, next to `creature/hp`, `creature/status`, and POST/DELETE `creature` for adding and removing). The body that works (2026-12-26) is `{ characterId, id, groupId, description, name }`: without `groupId` D&D Beyond answers 400 "Missing required field: groupId". `helper.py rename` sends `groupId` and `description` back unchanged, then checks the whole creature afterwards and stops if anything but the name changed. It still has a `{ properties: { name } }` fallback.

### Adding a named skeleton to Extras

1. Extras tab > Manage Extras > category **Summoned**, and search `skeleton`.
2. Press Add on the row named exactly "Skeleton" whose source is exactly "Monster Manual". The one marked (2014) has AC 13, not 14.
3. Click the new row and open Customize.
4. Fill in Max HP (23) and Name (A1) by focusing each field, sending the text with `Input.insertText`, then pressing Tab. The sheet saves when the field loses focus.

Read the character data afterwards to confirm it saved. In that data, an Extra is an entry in `creatures` with its own `id`, `name` and `removedHitPoints`. `groupId` 6 is Summoned and 2 is Familiar.

## What breaks first

| Symptom | Likely cause |
|---|---|
| "cannot see the buttons" | The sheet isn't on the Actions tab, or the site renamed its CSS classes |
| "pressed the button once but no roll appeared" | The site changed how the dice buttons respond |
| "no character sheet tab linked to a campaign" | Reload the sheet; if that fails, the broker has changed |

D&D Beyond's terms reportedly restrict automated tools; we haven't checked the current wording. Keep this personal and low-volume. Rolls it makes go to the shared Game Log, where the rest of the table can see them.
