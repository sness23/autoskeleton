#!/usr/bin/env python3
"""Jobs on the live D&D Beyond tabs that skel.mjs doesn't do. See playbook.md.

  helper.py status              are the sheet and map tabs open and answering?
  helper.py shot sheet|map F    save a screenshot to F
  helper.py spells              list the spellbook, with prepared spells marked
  helper.py add E9 E10 ...      create skeletons on the sheet (Max HP 23, or --hp N)
  helper.py add --zombie Z1 ... create zombies instead (Max HP 25)
  helper.py rename [--dry]      name everyone from roster.json, like "A1 Mosk" (--dry only shows what would change)
  helper.py remove E9 E10 ...   DELETE skeletons from the sheet
  helper.py unmap E9 E10 ...    remove their tokens from the map; the sheet keeps them
  helper.py grid F              save a map picture to F with each square's column,row drawn on it (needs Pillow)
  helper.py place C2=2,-10 ...  move skeletons to those squares
  helper.py self                your AC, AC bonuses and spell slots
  helper.py slots 1=0 2=1 ...   set how many slots of a level are used (for undoing tests)

Needs Chrome on --remote-debugging-port=9222 (the map may be in a second one on 9223) and the Python websocket-client package.
"""
import base64, json, math, pathlib, re, sys, time, urllib.request
from collections import Counter
import websocket

PORTS = {"sheet": [9222], "map": [9223, 9222]}  # the map can be in a second browser; first one found is used
SKEL = (pathlib.Path(__file__).parent / "skel.mjs").read_text()


class Tab:
    def __init__(self, kind):
        pattern = {"sheet": r"dndbeyond\.com/characters/\d+/?([?#]|$)", "map": r"dndbeyond\.com/games/\d+"}[kind]
        tabs = []
        for port in PORTS[kind]:
            try:
                tabs = json.load(urllib.request.urlopen(f"http://localhost:{port}/json/list", timeout=5))
            except OSError:
                continue
            tabs = [t for t in tabs if t["type"] == "page" and re.search(pattern, t["url"])]
            if tabs:
                break
        if len(tabs) != 1:
            sys.exit(f"expected one {kind} tab, found {len(tabs)}")
        self.url, self.n = f"{tabs[0]['url']} (port {port})", 0
        self.ws = websocket.create_connection(tabs[0]["webSocketDebuggerUrl"], suppress_origin=True, timeout=150)

    def send(self, method, **params):
        self.n += 1
        self.ws.send(json.dumps({"id": self.n, "method": method, "params": params}))
        while True:
            try:
                r = json.loads(self.ws.recv())
            except websocket.WebSocketTimeoutException:
                sys.exit("the tab is not answering; it may have crashed. Bring it to the front or reload it.")
            except (websocket.WebSocketConnectionClosedException, ConnectionError):
                sys.exit("the tab or its browser was closed")
            if r.get("id") == self.n:
                if "error" in r:
                    sys.exit(f"{method}: {r['error']['message']}")
                return r["result"]

    def js(self, expression):
        r = self.send("Runtime.evaluate", expression=expression, returnByValue=True, awaitPromise=True)
        if "exceptionDetails" in r:
            sys.exit("page error: " + str(r["exceptionDetails"].get("exception", {}).get("description"))[:400])
        return r["result"].get("value")

    def run(self, body):
        """Run a function body with the sheet helpers below in scope."""
        return self.js("(async()=>{" + SHEET_JS + body + "})()")

    def widen(self):
        """Lay the page out large, whatever the browser zoom. Ends by itself when this program disconnects.

        Zoomed in, the sheet becomes a tablet layout with no Extras tab, and map tokens go off screen."""
        size = lambda k: (self.send("Emulation.setDeviceMetricsOverride", width=round(1600 * k), height=round(1100 * k), deviceScaleFactor=0, mobile=False), time.sleep(1.5))
        size(1)
        if (width := self.js("innerWidth")) < 1500:
            size(1600 / width)

    def shot(self, path):
        pathlib.Path(path).write_bytes(base64.b64decode(self.send("Page.captureScreenshot", format="png")["data"]))


SHEET_JS = r"""
const w = ms => new Promise(f => setTimeout(f, ms));
const until = async f => { for (let i = 0; i < 240; i++) { const x = f(); if (x) return x; await w(250); } throw new Error('waited a minute for: ' + f); };
const text = x => (x?.innerText ?? '').trim();
const bare = s => s.trim().replace(/\*$/, '');   // a * marks a customized name
const character = async () => {
  const { token } = await (await fetch('https://auth-service.dndbeyond.com/v1/cobalt-token', { method: 'POST', credentials: 'include' })).json();
  const id = location.pathname.match(/characters\/(\d+)/)[1];
  return (await (await fetch('https://character-service.dndbeyond.com/character/v5/character/' + id, { headers: { Authorization: 'Bearer ' + token } })).json()).data;
};
// label is the first word of the name when it looks like A1, kind is from the creature type.
const extras = async () => (await character()).creatures.map(c => ({ id: c.id, name: c.name, ac: c.definition.armorClass, group: c.groupId,
  label: /^[A-Z]+\d+$/.test((c.name || '').split(' ')[0]) ? c.name.split(' ')[0] : null,
  kind: /zombie/i.test(c.definition.name) ? 'zombie' : /skeleton/i.test(c.definition.name) ? 'skeleton' : null }));
const openTab = async name => { (await until(() => [...document.querySelectorAll('[role=tab],[role=radio],button')].find(b => text(b).toLowerCase() === name))).click(); await w(1000); };
const rows = () => [...document.querySelectorAll('.ct-extra-row')];
const rowName = r => bare(text(r).split('\n')[0]);
const openRow = r => (r.querySelector('.ct-extra-row__primary') || r).click();
const leaf = t => [...document.querySelectorAll('*')].filter(e => e.children.length === 0 && bare(e.textContent) === t);
const hpBox = () => { let b = leaf('Max HP')[0]; while (b && !b.querySelector('input')) b = b.parentElement; return b?.querySelector('input'); };
const nameBox = () => { for (let p = leaf('Max HP')[0]; p; p = p.parentElement) { const i = [...p.querySelectorAll('input')].find(i => i.type === 'text' && /^(Skeleton|Zombie|[A-Z]+\d+( .*)?)$/.test(i.value || i.placeholder)); if (i) return i; } };
"""


def check_labels(labels):
    # The familiar has no such label, so it can never be picked.
    if not labels or not all(re.fullmatch(r"[A-Z]\d+", l) for l in labels) or len(set(labels)) != len(labels):
        sys.exit("give skeleton labels one by one, like: E9 E10 F1")


def status():
    for kind in ("sheet", "map"):
        t = Tab(kind)
        ready = t.js("!!window[Symbol.for('@dndbeyond/message-broker-lib')]?.gameId" if kind == "sheet" else "!!document.querySelector('[data-testid=select-tool]')")
        print(kind, t.url, "ready" if ready else "open, but not ready (sheet: reload it; map: nobody is hosting, or it disconnected)")


def spells():
    book = Tab("sheet").run("""const d = await character();
      return d.classSpells.flatMap(c => c.spells).map(s => [s.definition.level, s.definition.name, s.prepared]);""")
    for level, name, prepared in sorted(book):
        print(level, "*" if prepared else " ", name)
    print(sum(p for *_, p in book), "prepared;", sum(l > 0 for l, *_ in book), "in the book")


ADD = {"skeleton": {"search": "skeleton", "heading": "Skeleton", "ac": 14},
       "zombie": {"search": "zombie", "heading": "Zombie", "ac": 8}}


def add(labels, max_hp, kind="skeleton"):
    k = ADD[kind]
    t = Tab("sheet")
    t.send("Page.bringToFront")
    t.send("Page.reload")
    time.sleep(8)
    t.widen()
    before = t.run("return await extras()")
    if clash := [c["name"] for c in before if c["label"] in labels]:
        sys.exit(f"already there: {clash}")
    if any(c["group"] == 6 and (not c["name"] or c["name"] in ("Skeleton", "Zombie")) for c in before):
        sys.exit("there is an unnamed summoned skeleton or zombie already; name or delete it first")
    t.run("""await openTab('extras');
      [...document.querySelectorAll('button,[role=button]')].find(b => /manage extras/i.test(text(b))).click();
      const pane = () => document.querySelector('.ct-extra-manage-pane');
      (await until(() => [...(pane()?.querySelectorAll('input[type=radio]') || [])].find(r => (r.closest('label') || r.parentElement).textContent.trim() === 'Summoned'))).click();
      const i = await until(() => [...pane().querySelectorAll('input[type=search]')].find(i => /Name, Type/.test(i.placeholder)));
      await w(1000);
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, """ + json.dumps(k["search"]) + """);
      i.dispatchEvent(new Event('input', { bubbles: true }));
      await w(2000);""")
    for n in range(len(labels)):
        # Exactly "Monster Manual": the (2014) one has AC 13 instead of 14.
        # The list loads slowly after a reload, so wait for it.
        t.run("""const find = () => [...document.querySelectorAll('.ct-extra-manage-pane__extra')].filter(r => text(r.querySelector('.ddbc-collapsible__heading')) === """ + json.dumps(k["heading"]) + """
            && [...r.querySelectorAll('[class*=styles_name]')].map(text).join() === 'Monster Manual');
          await until(() => find().length);
          const r = find(), b = r.length === 1 && [...r[0].querySelectorAll('button')].find(b => /^add$/i.test(text(b)));
          if (!b) throw new Error('found ' + r.length + ' matching rows to add');
          b.click(); await w(2500);""")
        now = t.run("return await extras()")
        if len(now) != len(before) + n + 1 or now[-1]["ac"] != k["ac"] or now[-1]["group"] != 6:
            sys.exit(f"adding went wrong, look at the sheet: {now[-1]}")

    def type_in(value):  # the sheet saves a field when it loses focus
        t.send("Input.insertText", text=value)
        time.sleep(0.3)
        for kind in ("rawKeyDown", "keyUp"):
            t.send("Input.dispatchKeyEvent", type=kind, key="Tab", code="Tab", windowsVirtualKeyCode=9)
        time.sleep(0.9)

    for label in labels:
        ok = t.run("""const H = """ + json.dumps(k["heading"]) + """; const r = rows().find(r => /Medium Undead/.test(text(r)) && rowName(r) === H); if (!r) return 'no unnamed row';
          openRow(r); await w(1000);
          if (!hpBox()) { leaf('Customize').pop().click(); await w(700); }
          const x = hpBox(), n = nameBox();
          if (x?.type !== 'number' || (n?.value || n?.placeholder) !== H) return 'unexpected panel';
          x.focus(); x.select(); return true;""")
        if ok is not True:
            sys.exit(f"{label}: {ok}")
        type_in(str(max_hp))
        if t.run("const x = nameBox(); x.focus(); x.select(); return document.activeElement === x;") is not True:
            sys.exit(f"{label}: cannot reach the name field")
        type_in(label)
    t.run("await openTab('actions');")
    names = [c["name"] for c in t.run("return await extras()")]
    print("added", kind + "s", *labels) if all(names.count(l) == 1 for l in labels) else sys.exit(f"names did not save correctly: {names}")


def rename(dry):
    roster = {r["label"]: r for r in json.loads((pathlib.Path(__file__).parent / "roster.json").read_text())}
    t = Tab("sheet")
    army = [c for c in t.run("return await extras()") if c["label"] and c["kind"]]
    todo = []
    for c in army:
        r = roster.get(c["label"])
        if not r or c["name"] == f'{c["label"]} {r["name"]}':
            continue
        if r["kind"] != c["kind"]:
            sys.exit(f'{c["label"]} is a {c["kind"]} on the sheet but a {r["kind"]} in roster.json; stopping')
        todo.append((c, f'{c["label"]} {r["name"]}'))
    for c, new in todo:
        print(f'{c["name"]} -> {new}')
    if dry or not todo:
        print(len(todo), "to rename" + (" (dry run, nothing changed)" if dry else ""))
        return
    # The sheet saves a creature's name with PUT character/v5/creature (CREATURE_DATA_SET: { id, properties }).
    # Try the flat body first, then { properties }; keep whichever the first rename shows works.
    shapes = ["flat", "properties"]
    for c, new in todo:
        for shape in list(shapes):
            got = t.run("const c = " + json.dumps({"id": c["id"], "name": new, "shape": shape}) + """;
              const { token } = await (await fetch('https://auth-service.dndbeyond.com/v1/cobalt-token', { method: 'POST', credentials: 'include' })).json();
              const characterId = Number(location.pathname.match(/characters\\/(\\d+)/)[1]);
              // Everything about this creature except its name, to check the PUT changed nothing else.
              const rest = d => { const x = d.creatures.find(x => String(x.id) === String(c.id)); if (!x) return null; const { name, ...other } = x;
                return JSON.stringify([other, d.characterValues.filter(v => String(v.valueId) === String(c.id))]); };
              const before = await character(), was = rest(before);
              const x = before.creatures.find(x => String(x.id) === String(c.id));
              // groupId is required (a 400 says so without it); description is sent back unchanged.
              const keep = { groupId: x.groupId, description: x.description };
              const body = c.shape === 'flat' ? { characterId, id: c.id, ...keep, name: c.name } : { characterId, id: c.id, ...keep, properties: { name: c.name } };
              const r = await fetch('https://character-service.dndbeyond.com/character/v5/creature', { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(body) });
              if (!r.ok) return 'D&D Beyond said ' + r.status;
              const now = await character();
              if (rest(now) !== was) return 'CHANGED: something besides the name changed; look at it on the sheet';
              return now.creatures.find(x => String(x.id) === String(c.id))?.name;""")
            if str(got).startswith("CHANGED"):
                sys.exit(f'{c["label"]}: {got}; stopping')
            if got == new:
                shapes = [shape]
                break
            if len(shapes) == 1:
                sys.exit(f'{c["label"]}: rename did not stick ({got!r}); stopping')
        else:
            sys.exit(f'{c["label"]}: neither way of renaming worked ({got!r}); stopping')
        print("renamed", new)


def remove(labels):
    t = Tab("sheet")
    t.send("Page.bringToFront")
    saved = lambda: {c["id"]: c["label"] for c in t.run("return await extras()")}
    now = saved()
    if bad := [l for l in labels if list(now.values()).count(l) != 1]:
        sys.exit(f"not on the sheet exactly once: {bad}")
    t.widen()
    t.run("await openTab('extras');")
    for label in labels:
        done = t.run("const L = " + json.dumps(label) + """; const r = rows().filter(r => rowName(r).split(' ')[0] === L);
          if (r.length !== 1) return r.length + ' rows';
          openRow(r[0]);
          for (let i = 0; i < 30; i++) {
            await w(150);
            const b = [...document.querySelectorAll('button')].filter(b => /^delete$/i.test(text(b)));
            const lines = b.length === 1 ? text(b[0].closest('[class*=pane]')).split('\\n').map(bare) : [];
            if (lines.slice(0, 3).some(x => x.split(' ')[0] === L) && lines.includes('Summoned')) { b[0].click(); await w(1200); return true; }
          }
          return 'its panel did not open';""")
        if done is not True:
            sys.exit(f"{label}: {done}; stopping")
        for _ in range(12):
            after = saved()
            gone = [name for i, name in now.items() if i not in after]
            if gone:
                break
            time.sleep(0.5)
        if gone != [label]:
            sys.exit(f"{label}: expected only it to go, but lost {gone}; stopping")
        print("deleted", label)
        now = after
    t.run("await openTab('actions');")


def own_map(tab):
    """What skel.mjs's filtered reader returns, plus the skeletons' ids and where the squares are."""
    sheet = Tab("sheet")
    owner = sheet.js("location.pathname.match(/characters\\/(\\d+)/)[1]")
    ids = {c["label"]: str(c["id"]) for c in sheet.run("return await extras()") if c["label"] and c["kind"]}
    # READ returns only this character's tokens: never read the rest, some are hidden by the DM.
    read = re.search(r"const readMap = ownerId => `(.*?)`;\n", SKEL, re.S)[1].replace("${ownerId}", owner)
    seen = tab.js(read)
    if len(seen["scales"]) != 1:
        sys.exit("cannot tell the size of this map's squares")
    sq = seen["scales"][0] * 10
    # Squares line up with most of the skeletons already on the map.
    phase = lambda k: Counter(round(seen["tokens"][i][k] / sq % 1, 2) % 1 for i in ids.values() if i in seen["tokens"]).most_common(1)
    if not phase("x"):
        sys.exit("put at least one skeleton on the map first")
    px, py = phase("x")[0][0], phase("y")[0][0]
    center = lambda col, row: ((col + px) * sq, (py - 1 - row) * sq if py else -row * sq)
    return ids, read, seen["tokens"], sq, center


def measure(tab):
    tab.widen()
    view = tab.js(re.search(r"const VIEW = `(.*?)`;\n", SKEL, re.S)[1]) or sys.exit("cannot tell where the map is on screen; reload it")
    return lambda p: (view["x"] + p[0] * view["unit"], view["y"] - p[1] * view["unit"])


MENU_NAME = "(() => { let p = document.querySelector('[data-testid=edit-name-button]'); while (p && !p.innerText.trim()) p = p.parentElement; return p?.innerText.trim().split('\\n')[0].replace(/\\*$/, '') ?? ''; })()"


def grid(path):
    from PIL import Image, ImageDraw, ImageFont
    t = Tab("map")
    t.send("Page.bringToFront")
    _, _, tokens, sq, center = own_map(t)
    screen = measure(t)
    t.shot(path)
    im = Image.open(path).convert("RGB")
    k = im.width / t.js("innerWidth")
    # Only the part around your own tokens, with 6 squares to spare, enlarged until the numbers are readable.
    xs, ys = zip(*(screen((p["x"], p["y"])) for p in tokens.values()))
    one = screen((sq, 0))[0] - screen((0, 0))[0]
    box = [max(0, (min(xs) - 6 * one) * k), max(0, (min(ys) - 6 * one) * k), min(im.width, (max(xs) + 6 * one) * k), min(im.height, (max(ys) + 6 * one) * k)]
    zoom = min(90 / (one * k), 2000 / max(box[2] - box[0], box[3] - box[1]))
    im = im.crop([round(v) for v in box]).resize((round((box[2] - box[0]) * zoom), round((box[3] - box[1]) * zoom)))
    draw, font = ImageDraw.Draw(im), ImageFont.load_default(size=max(10, 0.2 * one * k * zoom))
    for col in range(-40, 41):
        for row in range(-40, 41):
            x, y = screen(center(col, row))
            x, y = (x * k - box[0]) * zoom, (y * k - box[1]) * zoom
            if 0 < x < im.width and 0 < y < im.height:
                draw.text((x, y), f"{col},{row}", font=font, fill=(255, 0, 255), stroke_width=2, stroke_fill="white", anchor="mm")
    im.save(path)
    print("saved", path)


def place(words):
    want = {}
    for w in words:
        m = re.fullmatch(r"([A-Z]\d+)=(-?\d+),(-?\d+)", w) or sys.exit(f"cannot read {w!r}; like: C2=2,-10")
        want[m[1]] = (int(m[2]), int(m[3]))
    check_labels(list(want))
    if len(want) != len(words) or len(set(want.values())) != len(want):
        sys.exit("one square per skeleton, please")
    t = Tab("map")
    t.send("Page.bringToFront")
    ids, read, tokens, sq, center = own_map(t)
    if missing := [l for l in want if ids.get(l) not in tokens]:
        sys.exit(f"not on the map: {missing}")
    goal = {l: center(*c) for l, c in want.items()}
    at = lambda i: (tokens[i]["x"], tokens[i]["y"])
    staying = [i for i in tokens if i not in {ids[l] for l in want}]
    if any(math.dist(at(i), g) < sq / 2 for i in staying for g in goal.values()):
        sys.exit("one of your own tokens that isn't moving is on one of those squares; nobody moved")
    screen = measure(t)
    mouse = lambda kind, p, **more: t.send("Input.dispatchMouseEvent", type=kind, x=p[0], y=p[1], **more)
    todo = [l for l in want if math.dist(at(ids[l]), goal[l]) > 0.05]
    moved = 0
    while todo:
        # Go where nobody is still waiting to leave, so tokens never stack.
        label = next((l for l in todo if all(o == l or math.dist(at(ids[o]), goal[l]) >= 0.85 * sq for o in todo)), None)
        if not label:
            sys.exit(f"they are in each other's way; {moved} moved, left: {todo}")
        a, b = screen(at(ids[label])), screen(goal[label])
        if any(t.js(f"document.elementFromPoint({x}, {y})?.tagName") != "CANVAS" for x, y in (a, b)):
            sys.exit(f"{label} or its square is off screen or behind a panel; {moved} moved")
        mouse("mouseMoved", a)
        time.sleep(0.1)
        for kind in ("mousePressed", "mouseReleased"):
            mouse(kind, a, button="left", clickCount=1)
        time.sleep(0.4)
        if t.js(MENU_NAME) != label:  # don't print what it was: it could be somebody else's
            sys.exit(f"clicked {label} but something else was selected; {moved} moved")
        mouse("mousePressed", a, button="left", buttons=1, clickCount=1)
        time.sleep(0.06)
        for i in range(1, 7):
            mouse("mouseMoved", (a[0] + (b[0] - a[0]) * i / 6, a[1] + (b[1] - a[1]) * i / 6), button="left", buttons=1)
            time.sleep(0.025)
        mouse("mouseReleased", b, button="left", clickCount=1)
        for _ in range(12):
            time.sleep(0.15)
            tokens = t.js(read)["tokens"]
            if math.dist(at(ids[label]), goal[label]) < 0.05:
                break
        else:
            sys.exit(f"{label} did not land where expected; {moved} moved")
        todo.remove(label)
        moved += 1
    print(moved, "moved;", len(want), "in place")


def my_state(change=""):
    store = re.search(r"const STORE = `(.*?)`;\n", SKEL, re.S)[1].replace("\\\\", "\\")
    me = Tab("sheet").js("(async () => {" + store + change + " return readSelf(); })()")
    print("AC", me["ac"], "| AC bonus:", me["misc"]["value"] or 0, me["misc"]["notes"] or "")
    print("slots used:", "  ".join(f"level {i + 1}: {u} of {m}" for i, (u, m) in enumerate(zip(me["used"], me["max"])) if m))


def slots(words):
    if not words or not all(re.fullmatch(r"[1-9]=\d", w) for w in words):
        sys.exit("like: slots 1=0 2=1")
    used = {f"level{w[0]}": int(w[2]) for w in words}
    my_state(f"send('SPELL_LEVEL_SPELL_SLOTS_SET', {json.dumps(used)}); await new Promise(r => setTimeout(r, 1500));")


def unmap(labels):
    owner = Tab("sheet").js("location.pathname.match(/characters\\/(\\d+)/)[1]")
    ids = {c["label"]: str(c["id"]) for c in Tab("sheet").run("return await extras()") if c["label"] and c["kind"]}
    if missing := [l for l in labels if l not in ids]:
        sys.exit(f"not on the sheet: {missing} (unmap before remove)")
    # Shared with skel.mjs. READ returns only this character's tokens: never read the rest, some are hidden by the DM.
    read = re.search(r"const readMap = ownerId => `(.*?)`;\n", SKEL, re.S)[1].replace("${ownerId}", owner)
    view_js = re.search(r"const VIEW = `(.*?)`;\n", SKEL, re.S)[1]
    t = Tab("map")
    t.send("Page.bringToFront")
    tokens = lambda: t.js(read)["tokens"]
    tokens()
    t.widen()
    view = t.js(view_js) or sys.exit("cannot tell where the map is on screen; reload it")
    for label in labels:
        before = tokens()
        if ids[label] not in before:
            print(label, "is not on the map")
            continue
        p = before[ids[label]]
        x, y = view["x"] + p["x"] * view["unit"], view["y"] - p["y"] * view["unit"]
        if t.js(f"document.elementFromPoint({x}, {y})?.tagName") != "CANVAS":
            sys.exit(f"{label} is off screen or behind a panel; stopping")
        t.send("Input.dispatchMouseEvent", type="mouseMoved", x=x, y=y)
        time.sleep(0.1)
        for kind in ("mousePressed", "mouseReleased"):
            t.send("Input.dispatchMouseEvent", type=kind, x=x, y=y, button="left", clickCount=1)
        time.sleep(0.5)
        name = t.js("(() => { let p = document.querySelector('[data-testid=edit-name-button]'); while (p && !p.innerText.trim()) p = p.parentElement; return p?.innerText.trim().split('\\n')[0].replace(/\\*$/, '') ?? ''; })()")
        if name.split(" ")[0] != label:
            sys.exit(f"clicked {label} but the menu says {name!r}; stopping")
        t.js("document.querySelector('[data-testid=delete-button]').click()")
        for _ in range(16):
            time.sleep(0.25)
            gone = set(before) - set(tokens())
            if gone:
                break
        if gone != {ids[label]}:
            sys.exit(f"{label}: expected only its token to go; stopping")
        print("removed", label, "from the map")


if __name__ == "__main__":
    cmd, *args = sys.argv[1:] or ["help"]
    if cmd == "status":
        status()
    elif cmd == "shot" and len(args) == 2 and args[0] in ("sheet", "map"):
        Tab(args[0]).shot(args[1])
    elif cmd == "grid" and len(args) == 1:
        grid(args[0])
    elif cmd == "place" and args:
        place(args)
    elif cmd == "self":
        my_state()
    elif cmd == "slots":
        slots(args)
    elif cmd == "spells":
        spells()
    elif cmd == "rename":
        rename("--dry" in args)
    elif cmd in ("add", "remove", "unmap"):
        kind = "zombie" if cmd == "add" and "--zombie" in args else "skeleton"
        if "--zombie" in args:
            args.remove("--zombie")
        max_hp = 25 if kind == "zombie" else 23
        if cmd == "add" and "--hp" in args:
            i = args.index("--hp")
            max_hp = int(args[i + 1])
            del args[i:i + 2]
        check_labels(args)
        add(args, max_hp, kind) if cmd == "add" else remove(args) if cmd == "remove" else unmap(args)
    else:
        print(__doc__)
