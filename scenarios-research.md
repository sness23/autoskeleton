# What the DM can do to the skeletons, and how we could track it

Research from 2026-12-18 for the next campaign (horror, probably undead, somewhere cold). Nothing here is built yet.

## What D&D Beyond can store

| Where | What it holds | Who sees it |
|---|---|---|
| **The sheet's Extras** (each skeleton) | Name, removed HP, temporary HP, an unused `description`, and the stat block. **No conditions**, no notes per fight | The player; the DM can open the sheet |
| **The map token** (each skeleton) | Position, a name and a hidden flag. The site also supports **conditions on tokens** (`makeTokenSetConditionAction`, the user's `canUseConditionsEffects` and `canUseTokenConditionsBadge` flags are on, and the campaign shows condition icons on token labels). Spike (2026-12-20): players **can't** set conditions on companion tokens (the menu item is disabled), only on their own character token | Everyone at the table |
| **Map overlays** | Shapes a player can draw: `circle` (seen), and the overlay tool's other shapes. Each has `type`, `position`, `size`, `rotation`, `color`, `hidden` | Everyone, unless hidden by the DM |
| **The campaign settings** | Players can see the Bloodied state; condition icons are shown | |
| **Locally, on this computer** | Anything else, in a file next to `layouts.json` | Only us |

**Hidden things:** the map's store (`game.overlays`, `game.tokens`) also holds what the DM hid. Readers must keep filtering: own companions only, and only overlays with `hidden: false`.

### The overlay test
The user drew a red circle on the 9223 map. In the store it's `{type: 'circle', position: [0.73, -1.32], size: 1.17}`. A square is `tokenScale x 10` = 0.559 map units, so `size` is 2.1 squares. If `size` is the radius, that's a 10-foot-radius circle, and 13 of the user's tokens are inside it. If it's the diameter, only 2 are. A picture will settle which.

## The skeleton (2024 Monster Manual, as on the sheet)

AC 14, HP 23 with Undead Fortitude. STR 10, DEX 16, CON 15, INT 6, WIS 8, CHA 5. **Vulnerable to bludgeoning, immune to poison damage, can't be Exhausted or Poisoned.** Everything else can happen to them: Charmed, Frightened, Prone, Restrained, Grappled, Blinded, Paralyzed, Stunned, Incapacitated.

## What the DM can throw at them

| # | Scenario | Example | What we need to do |
|---|---|---|---|
| 1 | One attack on one skeleton | Ghoul claws A3 for 7 slashing | `hurt A3 7`, with damage type |
| 2 | Several attacks spread around | A wight's multiattack on A1 and A2 | `hurt A1 7, A2 9` in one line |
| 3 | **Area damage with a save** | Ice storm: 20-foot circle, DEX save, half on success | Pick who is inside (map shape or labels), roll the saves, hurt failed and passed |
| 4 | Area damage with no save | A collapsing ceiling | Pick who is inside, hurt them all |
| 5 | A zone that hurts each turn | Spike Growth, Cloudkill (immune), Wall of Fire | Remember the zone and who is inside; repeat each round |
| 6 | **Damage type matters** | Bludgeoning is doubled; poison does nothing | `hurt ... 12 bludgeoning` doubles it; poison is ignored |
| 7 | A save that gives a condition | Web (DEX, Restrained), Turn Undead (WIS, Frightened and can't act), Fear (WIS, Frightened) | Roll saves; failed ones get the condition |
| 8 | **Conditions change their attacks** | Prone, Restrained, Blinded or Frightened attackers roll with disadvantage | Volleys where some skeletons roll with disadvantage and others don't |
| 9 | The target changes their attacks | The target is invisible, in magical darkness, prone (ranged), past 80 feet (shortbow), or a skeleton has an enemy within 5 feet | Per-volley or per-skeleton advantage and disadvantage |
| 10 | Cover | Behind the broken wall: +2 AC and +2 to DEX saves; three-quarter cover is +5 | A save bonus for some skeletons |
| 11 | Auto-fail saves | Paralyzed or Stunned skeletons automatically fail STR and DEX saves | Skip the roll for them |
| 12 | Healing | Undead Vitality, Spirit Lantern's Repair Undead, Wither and Bloom | `heal` exists |
| 13 | Temporary HP | Death's Master at level 14 gives all of them temporary HP | The sheet has a field for it |
| 14 | Destroyed, then raised again | Animate Dead on the bones | Reset to full HP, clear conditions |
| 15 | **The enemy resists the skeletons' damage** | Many undead resist or are immune to necrotic; some resist piercing | `dmg` already splits piercing and necrotic; add resist, immune or vulnerable for each |
| 16 | Control runs out | 24 hours after the last casting on a squad | Track when each squad was last cast on |
| 17 | Conditions end | "Until the end of your next turn", "1 minute", "until it takes damage" (Turned) | A round counter, or clear them by hand |

## Ideas for how to pick who is affected

1. **By label**, as now: `A1-A5`, `C`, `failed`, `passed`.
2. **By a shape on the map:** the user draws an overlay, the program finds which of the user's skeletons are inside it.
3. **By a shape typed in squares:** `circle 4 at 2,-3` (20 feet across), `cone 15 from Askeletor toward 3,1`, `line 60`. Uses the same square numbers as `place`.
4. **By condition:** `prone`, `restrained`, `bloodied`.

## Open questions

- ~~Is an overlay's `size` its radius or its diameter?~~ Radius (measured 2026-12-21).
- ~~Can a player put conditions on their own companion tokens?~~ No (spike, 2026-12-20).
- Does the 2024 rule count a token as inside an area if any part of its square is covered, or only its center?

## Spike results (2026-12-20)

- **Conditions:** players can't set them on companion tokens; we don't work around that.
- **Ring colors:** players can. Token menu → Ring → a color (pink, red, orange, yellow, green, blue, purple, parchment, white, grey, black) or remove. It needs a real mouse event from the DevTools Protocol; `.click()` does nothing, and selecting a token can take up to 3 tries. So rings can stand in for conditions (red is already dead).
