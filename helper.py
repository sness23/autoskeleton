#!/usr/bin/env python3
"""Jobs on the live D&D Beyond tabs that skel.mjs doesn't do. See playbook.md.

  helper.py status              are the sheet and map tabs open and answering?
  helper.py shot sheet|map F    save a screenshot to F
  helper.py spells              list the spellbook, with prepared spells marked
  helper.py add E9 E10 ...      create skeletons on the sheet (Max HP 23, or --hp N)
  helper.py remove E9 E10 ...   DELETE skeletons from the sheet
  helper.py unmap E9 E10 ...    remove their tokens from the map; the sheet keeps them

Needs Chrome on --remote-debugging-port=9222 (the map may be in a second one on 9223) and the Python websocket-client package.
"""
import base64, json, pathlib, re, sys, time, urllib.request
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
const extras = async () => (await character()).creatures.map(c => ({ id: c.id, name: c.name, ac: c.definition.armorClass, group: c.groupId }));
const openTab = async name => { (await until(() => [...document.querySelectorAll('[role=tab],[role=radio],button')].find(b => text(b).toLowerCase() === name))).click(); await w(1000); };
const rows = () => [...document.querySelectorAll('.ct-extra-row')];
const rowName = r => bare(text(r).split('\n')[0]);
const openRow = r => (r.querySelector('.ct-extra-row__primary') || r).click();
const leaf = t => [...document.querySelectorAll('*')].filter(e => e.children.length === 0 && bare(e.textContent) === t);
const hpBox = () => { let b = leaf('Max HP')[0]; while (b && !b.querySelector('input')) b = b.parentElement; return b?.querySelector('input'); };
const nameBox = () => { for (let p = leaf('Max HP')[0]; p; p = p.parentElement) { const i = [...p.querySelectorAll('input')].find(i => i.type === 'text' && /^(Skeleton|[A-Z]+\d+)$/.test(i.value || i.placeholder)); if (i) return i; } };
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


def add(labels, max_hp):
    t = Tab("sheet")
    t.send("Page.bringToFront")
    t.send("Page.reload")
    time.sleep(8)
    t.widen()
    before = t.run("return await extras()")
    if clash := [c["name"] for c in before if c["name"] in labels]:
        sys.exit(f"already there: {clash}")
    if any(c["group"] == 6 and not c["name"] for c in before):
        sys.exit("there is an unnamed summoned skeleton already; name or delete it first")
    t.run("""await openTab('extras');
      [...document.querySelectorAll('button,[role=button]')].find(b => /manage extras/i.test(text(b))).click();
      const pane = () => document.querySelector('.ct-extra-manage-pane');
      (await until(() => [...(pane()?.querySelectorAll('input[type=radio]') || [])].find(r => (r.closest('label') || r.parentElement).textContent.trim() === 'Summoned'))).click();
      const i = await until(() => [...pane().querySelectorAll('input[type=search]')].find(i => /Name, Type/.test(i.placeholder)));
      await w(1000);
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'skeleton');
      i.dispatchEvent(new Event('input', { bubbles: true }));
      await w(2000);""")
    for k in range(len(labels)):
        # Exactly "Monster Manual": the (2014) one has AC 13 instead of 14.
        # The list loads slowly after a reload, so wait for it.
        t.run("""const find = () => [...document.querySelectorAll('.ct-extra-manage-pane__extra')].filter(r => text(r.querySelector('.ddbc-collapsible__heading')) === 'Skeleton'
            && [...r.querySelectorAll('[class*=styles_name]')].map(text).join() === 'Monster Manual');
          await until(() => find().length);
          const r = find(), b = r.length === 1 && [...r[0].querySelectorAll('button')].find(b => /^add$/i.test(text(b)));
          if (!b) throw new Error('found ' + r.length + ' matching skeletons to add');
          b.click(); await w(2500);""")
        now = t.run("return await extras()")
        if len(now) != len(before) + k + 1 or now[-1]["ac"] != 14 or now[-1]["group"] != 6:
            sys.exit(f"adding went wrong, look at the sheet: {now[-1]}")

    def type_in(value):  # the sheet saves a field when it loses focus
        t.send("Input.insertText", text=value)
        time.sleep(0.3)
        for kind in ("rawKeyDown", "keyUp"):
            t.send("Input.dispatchKeyEvent", type=kind, key="Tab", code="Tab", windowsVirtualKeyCode=9)
        time.sleep(0.9)

    for label in labels:
        ok = t.run("""const r = rows().find(r => /Medium Undead/.test(text(r)) && rowName(r) === 'Skeleton'); if (!r) return 'no unnamed row';
          openRow(r); await w(1000);
          if (!hpBox()) { leaf('Customize').pop().click(); await w(700); }
          const x = hpBox(), n = nameBox();
          if (x?.type !== 'number' || (n?.value || n?.placeholder) !== 'Skeleton') return 'unexpected panel';
          x.focus(); x.select(); return true;""")
        if ok is not True:
            sys.exit(f"{label}: {ok}")
        type_in(str(max_hp))
        if t.run("const x = nameBox(); x.focus(); x.select(); return document.activeElement === x;") is not True:
            sys.exit(f"{label}: cannot reach the name field")
        type_in(label)
    t.run("await openTab('actions');")
    names = [c["name"] for c in t.run("return await extras()")]
    print("added", *labels) if all(names.count(l) == 1 for l in labels) else sys.exit(f"names did not save correctly: {names}")


def remove(labels):
    t = Tab("sheet")
    t.send("Page.bringToFront")
    saved = lambda: {c["id"]: c["name"] for c in t.run("return await extras()")}
    now = saved()
    if bad := [l for l in labels if list(now.values()).count(l) != 1]:
        sys.exit(f"not on the sheet exactly once: {bad}")
    t.widen()
    t.run("await openTab('extras');")
    for label in labels:
        done = t.run("const L = " + json.dumps(label) + """; const r = rows().filter(r => rowName(r) === L);
          if (r.length !== 1) return r.length + ' rows';
          openRow(r[0]);
          for (let i = 0; i < 30; i++) {
            await w(150);
            const b = [...document.querySelectorAll('button')].filter(b => /^delete$/i.test(text(b)));
            const lines = b.length === 1 ? text(b[0].closest('[class*=pane]')).split('\\n').map(bare) : [];
            if (lines.slice(0, 3).includes(L) && lines.includes('Summoned')) { b[0].click(); await w(1200); return true; }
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


def unmap(labels):
    owner = Tab("sheet").js("location.pathname.match(/characters\\/(\\d+)/)[1]")
    ids = {c["name"]: str(c["id"]) for c in Tab("sheet").run("return await extras()")}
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
        if name != label:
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
    elif cmd == "spells":
        spells()
    elif cmd in ("add", "remove", "unmap"):
        max_hp = 23
        if cmd == "add" and "--hp" in args:
            i = args.index("--hp")
            max_hp = int(args[i + 1])
            del args[i:i + 2]
        check_labels(args)
        add(args, max_hp) if cmd == "add" else remove(args) if cmd == "remove" else unmap(args)
    else:
        print(__doc__)
