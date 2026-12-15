# Existing tools that work with D&D Beyond

D&D Beyond has **no official public API** and offers no support for third-party apps, extensions or bots. Every tool below relies on unofficial integration.

## Open-source projects worth extending

### AboveVTT — best fit
- Repo: https://github.com/cyruzzo/AboveVTT
- License: **AGPL-3.0**. A fork that we distribute has to stay AGPL.
- What it is: a Chrome extension that turns D&D Beyond into a full VTT (maps, tokens, monsters).
- Why it matters: **it already sends dice messages into the D&D Beyond Game Log.** `DiceRoller.js` grabs D&D Beyond's internal message broker and wraps its `dispatch`. It can re-send rolls with `sendTo: "everyone"`. `DDBApi.js` shows the auth-token flow. Details are in [ddb-internals.md](ddb-internals.md).
- Files to read first: `DiceRoller.js`, `DDBApi.js`.

### Beyond20
- Repo: https://github.com/kakaroto/Beyond20 (a fork is at https://github.com/PatrickCyr/Beyond20)
- License: GPL-3.0, with some parts MIT.
- Stores: [Chrome](https://chromewebstore.google.com/detail/beyond-20/gnblbpbepfbfmoobegdogkglpbhcjofh), [Firefox](https://addons.mozilla.org/firefox/addon/beyond-20)
- What it does: adds roll buttons to the D&D Beyond sheet and forwards rolls **out** to Roll20, Foundry VTT or Discord.
- Relevance: the source layout `src/dndbeyond/{base,content-scripts,page-scripts}` is a good reference for parsing the character sheet and injecting buttons. Its main direction is *away* from D&D Beyond, though, so it's less useful for showing rolls *in* D&D Beyond.
- The developer has said publicly that they talked with D&D Beyond about staying within the ToS. That's a useful precedent.

### Smaller and related projects
| Project | Notes |
|---------|-------|
| [ChazzBeyond](https://github.com/arranf/ChazzBeyond) | D&D Beyond → Discord roll poster |
| [beyondhelp](https://github.com/zeg-io/beyondhelp) | Older D&D Beyond helper extension |
| [dnd-beyond-kit](https://github.com/TaylorHo/dnd-beyond-kit) | D&D Beyond utility kit |
| [ImIOImI/DnD](https://github.com/ImIOImI/DnD) | Came up in searches about rolling minions and hordes |

## Closed-source or store-only tools (can't extend, but show what's possible)

| Tool | Notes |
|------|-------|
| [DDB Gamelog (Foundry module)](https://foundryvtt.com/packages/ddb-game-log), [IamWarHead/ddb-game-log](https://github.com/IamWarHead/ddb-game-log) | Brings D&D Beyond Game Log rolls into Foundry in real time. README says "**All rights reserved, not open source**", so don't copy its code. |
| [Rollwarden](https://addons.mozilla.org/en-US/firefox/addon/rollwarden/) (Firefox) | Hooks D&D Beyond's own dice roller. Tracks **several companions at once**, each with its own name and HP. Closest to the "minion" idea, but no batch attacks are documented. |
| [DnD Beyond Game Log (Chrome)](https://chrome.google.com/webstore/detail/dnd-beyond-game-log/dckkobfhocjadfiinhkklfkljepejahf) | Game Log related extension |
| [Dice Roll Broadcaster](https://chrome.google.com/webstore/detail/dice-roll-broadcaster/mhfpklhbmhjhibiejibkbbgeacfkjkop/) | Sends D&D Beyond rolls to Discord or Tabletop Simulator |
| [RollShare](https://chrome.google.com/webstore/detail/rollshare/amendmkcdpkapnbilciacnpdmaonnlmh) | Roll sharing |
| [DnD Beyond DM Tools](https://chromewebstore.google.com/detail/dnd-beyond-dm-tools/hdcfakddofdngmdlddmkhnkgceilcndn) | DM-side helpers |
| D&D Toolbox (Chrome) | Its developer said they were adding multi-expression rolls like `1d20+4 1d12+3 3d6+2`. Not confirmed that it shipped. |
| D&D Beyond Combat Tracker Enhancer | Adds checkboxes to stat blocks for tracking |

## CLI tools

I found **no CLI that drives D&D Beyond rolls**. The practical "CLI" options are:
- **Playwright or Puppeteer** controlling a logged-in Chrome window and clicking roll buttons. Claude Code's Playwright and Claude-in-Chrome tools can already do this interactively.
- A local Node script that runs a chosen number of attack rolls and prints a summary. It's useful alongside the sheet, but the rolls wouldn't appear in D&D Beyond.

## Built-in D&D Beyond features to use first
- **Extras tab**: add *Skeleton* as a creature on the character sheet. You get its attack buttons, which roll through D&D Beyond's dice and show in the Game Log.
- **Dice tray**: supports custom multi-die rolls, but not "N separate attacks with to-hit plus damage".
- **Mob rules (DMG)**: the community's usual workaround for large groups of minions. Instead of rolling each attack, you calculate how many hit.

## Sources
- https://github.com/cyruzzo/AboveVTT
- https://github.com/kakaroto/Beyond20
- https://github.com/IamWarHead/ddb-game-log
- https://www.dndbeyond.com/forums/d-d-beyond-general/d-d-beyond-feedback/10587-any-word-on-an-api
- https://www.dndbeyond.com/changelog/937-share-your-dice-rolls-digital-dice-open-beta
- https://www.dndbeyond.com/forums/d-d-beyond-general/general-discussion/10544-d-d-toolbox-chrome-extension?page=13
- https://www.dndbeyond.com/forums/d-d-beyond-general/general-discussion/38455-beyond20-integrating-d-d-beyond-with-roll20?page=28
