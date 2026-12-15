# D&D Beyond internals (unofficial)

## ✅ Verified live (2026-12-14, your Chrome over the debug port 9222, read-only probing)
Probed with `/tmp/claude-1026/s/201521330908/scratchpad/cdp_eval.py` (Runtime.evaluate). Nothing was dispatched.

- `window[Symbol.for("@dndbeyond/message-broker-lib")]` **exists** on both the character sheet and the campaign page.
- Broker methods: `gameId, userId, source, connectUrl, getMessagesUrl, status, subscribe, dispatch, fetchHistory, composeMessage, post, reset, connect, reconnect, validateStt, getMessages, flushQueue, ping, …`
- **Websocket:** `wss://game-log-api-live.dndbeyond.com/v1`
- **History REST:** `https://game-log-rest-live.dndbeyond.com/v1/getmessages`
- `source: "web"`, `status: "open"`
- **`composeMessage(t)`** fills in the envelope for us:
  ```js
  Object.assign({id: uuid(), dateTime: "" + Date.now(), gameId: this.gameId, userId: this.userId, source: this.source}, t)
  ```
  So we only supply `{eventType, data, ...}`.
- **`dispatch(t)`** runs `post()` locally (shows in your own log), and if connected it queues the message to the websocket and calls `connect()`.
- **Campaign tab** (`/games/6697464`, "Stormsworn"): `gameId = "6697464"`.
- **Character sheet** (`/characters/174672615`): `gameId = undefined` in one older tab. The character data shows it **is** in campaign Stormsworn (6697464), so that tab was just stale. Reload the sheet so its rolls go to the campaign log.
- **Character data:** `POST auth-service.dndbeyond.com/v1/cobalt-token` (with cookies), then `GET character-service.dndbeyond.com/character/v5/character/174672615` with a Bearer token. ✅ It returns classes and subclass features, `customActions`, `creatures` (Extras), `spellSlots` and `campaign`. The extension can read skeleton stats and bonuses from it automatically.

### Next capture step (needs one manual click)
Install a passive listener on the sheet that only logs, with no dispatch:
```js
const mb = window[Symbol.for("@dndbeyond/message-broker-lib")];
const orig = mb.dispatch.bind(mb);
window.__captured = [];
mb.dispatch = m => { window.__captured.push(structuredClone(m)); return orig(m); };
```
Then click one attack roll on the sheet and read `window.__captured`. That gives the exact `dice/roll/pending` and `dice/roll/fulfilled` payloads to clone for each skeleton.

Everything here comes from reading third-party source code, mainly AboveVTT. It is **undocumented and can change at any time**. Items marked ✅ were checked in source; ⚠️ means unverified.

## Auth: the Cobalt token ✅
From `AboveVTT/DDBApi.js`:

```js
const url = `https://auth-service.dndbeyond.com/v1/cobalt-token`;
const config = { method: 'POST', credentials: 'include' };   // uses the logged-in browser cookies
...
MYCOBALT_TOKEN = response.token;
MYCOBALT_TOKEN_EXPIRATION = Date.now() + ((response.ttl - 30) * 1000);
```

- It's sent as `Authorization: Bearer <token>` to services such as `character-service.dndbeyond.com`, `monster-service.dndbeyond.com` and `encounter-service.dndbeyond.com`.
- This only works from a logged-in browser context, which is why an **extension** is a much better fit than a standalone CLI.
- AboveVTT limits itself to 5 concurrent requests and retries with exponential backoff. D&D Beyond publishes **no rate limit**, so be polite.

## Sending a roll: the message broker ✅ (hook) / ⚠️ (exact payload)
AboveVTT doesn't open its own websocket. It reuses the page's internal broker:

```js
// DiceRoller.js (paraphrased)
this.ddbMB = window[Symbol.for('@dndbeyond/message-broker-lib')];
this.ddbDispatch = this.ddbMB.dispatch;                 // keep the original
this.ddbMB.dispatch = this.#wrappedDispatch.bind(this); // intercept every outgoing message
...
window.diceRoller.ddbDispatch(resendMessage);           // "Send To Everyone"
```

Fields seen on re-sent roll messages (⚠️ taken from a summary of the second half of `DiceRoller.js`, so check them in the source):

```jsonc
{
  "id": "<uuid>",
  "dateTime": 1734200000000,
  "eventType": "dice/roll/fulfilled",
  "messageScope": "gameId",
  "messageTarget": "<campaign/game id>",
  "data": {
    "rollId": "<uuid>",
    "sendTo": "everyone",
    "action": "Shortsword",
    "context": { "entityId": "<character id>", "messageScope": "gameId", ... },
    "rolls": [ /* diceNotation, rollType ("to hit"/"damage"), rollKind, result {values,total,text} */ ]
  },
  "isRevealed": true
}
```

**The best way to get the real shape:** open a character sheet in a campaign, wrap `dispatch` with a `console.log`, click one attack, and copy the message it logs. Then clone it for each skeleton.

## Receiving: Game Log events ✅
AboveVTT's `ddbonmessage` handler parses `event.data` as JSON and switches on `msg.eventType`:
- `dice/roll/pending`: the 3D dice are rolling
- `dice/roll/fulfilled`: the result. It reads `msg.data.rolls`, `msg.data.critRange`, `msg.data.action` and `msg.data.context.entityId`.
- `dice/roll/deferred`

⚠️ The websocket host is widely reported as `game-log-api-live.dndbeyond.com`, but I didn't confirm it in source. We don't need it if we go through the broker.

## Why this matters for the skeleton horde
- Sending `dice/roll/fulfilled` messages through the broker makes the rolls appear in **everyone's Game Log** as if they came from the sheet.
- The results are computed **by our code** (D&D Beyond's 3D dice don't animate them). Use `crypto.getRandomValues` so the rolls are honestly random, and tell your DM how the tool works.
- Batching: in the 100-skeleton case, put 10 skeletons' rolls in each message so the log isn't flooded. The `rolls` array appears to support several roll entries per message (⚠️ check this).

## Risks
- Internal symbol names and payloads change when D&D Beyond updates. Expect maintenance.
- Terms of Service: forum posts quote the ToS as forbidding "a scraper, bot, tool, or any other automated service" without written permission. Beyond20 and AboveVTT argue they only touch data already loaded in your own browser. Keep this personal-use, low-rate, and don't publish it to the Chrome Web Store without reading the current ToS: https://www.dndbeyond.com/terms-conditions
- Licenses: AboveVTT is AGPL-3.0 and Beyond20 is GPL-3.0. Copying their code means our project takes on the same license. ddb-game-log is all-rights-reserved, so don't copy it.

## Next steps to verify
1. Read the full `AboveVTT/DiceRoller.js`, especially the second half with the resend and `wrappedDispatch` code.
2. Read `Beyond20/src/dndbeyond/page-scripts/`.
3. Capture a real `dice/roll/fulfilled` message from your own sheet: DevTools → Console → wrap `dispatch`.
