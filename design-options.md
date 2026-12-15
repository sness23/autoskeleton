# Design options for autoskeleton

## Option A: script clicks the Skeleton "Extra" N times (quickest, closest to real D&D Beyond rolls)
1. On the character sheet, add **Skeleton** under Extras.
2. Playwright, Claude-in-Chrome or a small userscript clicks the Shortsword attack button and then the damage button, N times, with a short delay between clicks.

- ✅ Uses **D&D Beyond's own dice**: real 3D dice and real Game Log entries, with no fake payloads.
- ✅ Almost no reverse-engineering.
- ❌ Slow: about 1–2 s per roll, so 100 skeletons × 2 rolls takes several minutes. The log fills with 200 entries.
- ❌ Fragile CSS selectors.
- Good for a proof of concept tonight.

## Option B: our own Chrome MV3 extension using the message broker (recommended)
A content script plus a page script on `https://www.dndbeyond.com/characters/*`:

1. Inject a **"Skeleton Volley"** panel with: number of skeletons, weapon (sword or bow), target AC (optional), advantage/disadvantage, and batch size.
2. Roll locally with `crypto.getRandomValues`: d20+5 to hit, 1d6+3 damage, crits double the dice, natural 1s miss.
3. Show a summary: `23/40 hit · 2 crits · 97 piercing total`.
4. Post to the Game Log through `Symbol.for('@dndbeyond/message-broker-lib')`, cloning the shape of a **captured real** `dice/roll/fulfilled` message. Send one message per batch of 10 skeletons, labelled like `Skeletons 1–10: Shortsword`.
5. Optionally list each skeleton's HP and remove skeletons as they die.

- ✅ Fast, and the batches keep the log readable while still showing every roll.
- ✅ Self-contained, so no need to fork a large codebase.
- ❌ Depends on undocumented internals (see [ddb-internals.md](ddb-internals.md)).
- ❌ The 3D dice won't animate 100 rolls, only the log entries appear. (We could trigger one visible "volley" roll for show.)
- License: write our own code and use AboveVTT only as a *reference*, so we aren't bound by AGPL. Or fork AboveVTT and accept AGPL.

## Option C: add a "horde" feature to AboveVTT
- ✅ It already has the dice and broker plumbing, plus tokens on a map for 100 skeletons.
- ❌ Large codebase and AGPL. Only worth it if your table plays in AboveVTT anyway.

## Option D: standalone CLI
- Node or Python `autoskeleton roll 40 --weapon sword --ac 15`.
- ✅ Trivial to build, and it works anywhere.
- ❌ **Can't post to D&D Beyond** without borrowing the browser session (the Cobalt token needs your logged-in cookies). Use it as a companion to the sheet, or as the shared roll engine for Option B.

## Recommendation
Start with **A** as a 30-minute spike to confirm that the Extras plus Game Log flow works for your campaign. Then build **B**, with the roll math in a small shared module that both a CLI (Option D) and the extension can use.

## Proposed layout (Option B)
```
autoskeleton/
  extension/
    manifest.json         # MV3, matches https://www.dndbeyond.com/characters/*
    content.js            # injects panel, bridges to page context
    page.js               # runs in page world: message-broker hook + dispatch
    panel.css
  core/
    roll.js               # dice engine (crypto RNG), attack resolution, mob rules
  cli/
    autoskeleton.js       # node CLI over core/roll.js
  docs/                   # these md files
```

## Etiquette
- Tell the DM. The rolls are honestly random, but their results don't come from D&D Beyond's dice.
- Default to batched messages. A 200-line Game Log spam will annoy the table faster than 100 skeletons will annoy the BBEG.
