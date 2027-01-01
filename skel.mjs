#!/usr/bin/env node
// Tracks "Skeleton Archers - Volley" rolls and skeleton HP from an open D&D Beyond character sheet.
// Needs Chrome running with --remote-debugging-port=9222. See README.md.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { parseArgs } from 'node:util';
import { newVolley, addRoll, attackResult, summarize, toHitRows, SKELETON, ZOMBIE } from './volley.mjs';
import { isLabel, labelOf, kindOf, KINDS, damageFor, fortitudeDC, applyFortitude, sortArmy, alive, hp, pick, hurt, heal, splitDamage, grid, formation, guardSpots, parseMove, SAVES, rollSaves, splitSaves } from './army.mjs';
import { AC_SPELLS, isOn, setSpell } from './spells.mjs';
import { parseBuild, preparedNames, planBuild, matchBuild, listSpells, swapBuild } from './builds.mjs';
import { bloodied, hitDiceToRoll, heals, vitalityTarget } from './healing.mjs';
import { CONDITIONS, DISADVANTAGE, parseCond, addCond, clearCond, clearDead, attackGroups, autoFails, ringPlan, inCircle, restoreConds, condsOf } from './conditions.mjs';

const { values: opt } = parseArgs({ options: {
  ac: { type: 'string' }, bonus: { type: 'string' }, piercing: { type: 'string' }, necrotic: { type: 'string' },
  action: { type: 'string', default: 'Skeleton Archers - Volley' }, 'slam-action': { type: 'string', default: 'Zombie Horde - Slam' },
  port: { type: 'string', default: '9222' }, 'map-port': { type: 'string', default: '9223' }, square: { type: 'string' }, help: { type: 'boolean', short: 'h' },
} });
const HELP = `commands:
  hit 62    roll 62 attacks (starts a new volley); plain hit rolls one for each living skeleton
  hita 62   the same, all with advantage
  hitd 62   the same, all with disadvantage
  slam      the zombies' Slam: one for each living zombie (slam 10 rolls 10; slama, slamd)
            dmg works on whichever volley you rolled last: finish the skeletons, then the zombies
  dmg 13    13 is the lowest number that hits: roll damage for every hit
  dmg       same, using the last number you gave
  13        just count the hits for 13, without rolling damage
  new       start a new volley, e.g. when everything missed
  ac        forget the AC, for a new monster
  (Enter)   show the list again
  hp        show every skeleton's HP (Extras named A1, A2, B1...)
  hurt A1-A5 B2 14   take 14 HP off each (also: A for a whole squad, or all)
  hurt A1 14 bludgeoning   add the damage type: bludgeoning is doubled for skeletons, poison does nothing (bld, poi work)
  hurt Z1 14 crit    from a critical hit: zombies get no Undead Fortitude save
  heal A3 12         give HP back; doesn't raise the dead
  undo      reverse the last hurt or heal
  save dex 15 A1-A8  roll a saving throw for each; 15 is the DC (str dex con int wis cha)
            add adv or dis at the end for advantage or disadvantage
  save dex A1-A8     the same when you don't know the DC; then: dc 15
  hurt failed 28     after a save: hurt only those who failed (or: hurt passed 14)
  circle             as a target: the skeletons inside the newest circle drawn on the map (save dex 15 circle)
  cond prone A1-A5   give them a condition; their rings change on the map (cond prone failed works too)
  cond off A3        clear A3's conditions (cond off prone clears prone from everyone)
  cond               list who has what
  rings              set every ring on the map to match the conditions and the dead
  harvest A7         Harvest Undead: A7 drops to 0 and you heal 10; only while you're Bloodied
  cast 5             after a 5th-level necromancy spell: Life Manipulation, then Undead Vitality
                     on the most hurt skeleton within 60 feet (or name one: cast 5 A3)
  move C2 up 3       move skeletons on the map by squares: up down left right (or north south...)
  move A left 2 down 1   a whole squad, keeping its shape
  guard              everyone surrounds you on the map (or just some: guard A B)
  move back          undo the last move, guard or form
  mage               cast Mage Armor on yourself: uses a 1st-level slot, AC +3
  shield             cast Shield: uses a 1st-level slot, AC +5
  mage off           take the bonus off when it ends (or: shield off)
  shield 2           use a 2nd-level slot instead (works for mage too)
  build              list your saved spell builds, and which one is prepared now
  build trap         prepare that build's spells on the sheet, after a long rest
  build save trap    remember what's prepared on the sheet now, under a name
  map A     put squad A on the Maps VTT (same targets as hurt); skips any already there
  form all 5         line them up in rows of 5 on the map, starting from the first one
  form save keep     remember where everyone is now, under a name; form keep puts them back
  q         quit
options: --ac N, --bonus N (to-hit, default ${SKELETON.hitBonus}), --piercing N (added to the d6, default ${SKELETON.dmgBonus}),
         --necrotic N (per hit, default ${SKELETON.necrotic}), --action NAME, --slam-action NAME,
         --port N (sheet's browser, default 9222), --map-port N (map's browser, default 9223), --square N (one square in map units, if the map's own size is wrong)`;
if (opt.help) { console.log(HELP); process.exit(0); }

const int = s => { const n = Number(s); if (!Number.isInteger(n)) throw new Error(`not a whole number: ${s}`); return n; };
const rules = {
  ac: opt.ac ? int(opt.ac) : null,
  hitBonus: opt.bonus ? int(opt.bonus) : SKELETON.hitBonus,
  dmgBonus: opt.piercing ? int(opt.piercing) : SKELETON.dmgBonus,
  necrotic: opt.necrotic ? int(opt.necrotic) : SKELETON.necrotic,
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const started = Date.now();
const seen = new Set();
let volley = newVolley();

// --- Chrome -----------------------------------------------------------------
async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('cannot connect to the tab')); });
  const waiting = new Map();
  let id = 0;
  ws.onmessage = e => { const m = JSON.parse(e.data); waiting.get(m.id)?.(m); waiting.delete(m.id); };
  ws.onclose = () => { for (const f of waiting.values()) f({ error: { message: 'tab closed' } }); waiting.clear(); };
  const send = (method, params = {}) => new Promise((ok, no) => {
    if (ws.readyState !== WebSocket.OPEN) return no(new Error('tab closed'));
    // A crashed tab still accepts connections but never answers.
    const timer = setTimeout(() => no(new Error('a D&D Beyond tab is not answering; click on it, reload it if needed, and try again')), 20000);
    waiting.set(++id, m => { clearTimeout(timer); m.error ? no(new Error(m.error.message)) : ok(m.result); });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.split('\n')[0] ?? 'page error');
    return r.result.value;
  };
  return { send, evaluate, close: () => ws.close() };
}

const BROKER = `window[Symbol.for('@dndbeyond/message-broker-lib')]`;

async function findSheet() {
  let tabs;
  try { tabs = await (await fetch(`http://localhost:${opt.port}/json/list`)).json(); }
  catch { throw new Error(`no Chrome on port ${opt.port}; start it with --remote-debugging-port=${opt.port}`); }
  for (const t of tabs.filter(t => t.type === 'page' && /dndbeyond\.com\/characters\/\d+\/?([?#]|$)/.test(t.url))) {
    const tab = await connect(t.webSocketDebuggerUrl);
    // A sheet with no gameId is not linked to the campaign log.
    if (await tab.evaluate(`!!${BROKER}?.gameId`)) return tab;
    tab.close();
  }
  throw new Error('no character sheet tab linked to a campaign; open or reload the sheet');
}

// Subscribes once per page load, then hands over whatever has arrived since the last call.
// The queue is per process, so two copies of this program don't take each other's rolls.
const QUEUE = `window.__skel${process.pid}`;
const DRAIN = `(() => {
  const mb = ${BROKER};
  if (!mb) return [];
  if (!${QUEUE}) {
    const q = ${QUEUE} = [];
    mb.subscribe(m => { q.push(m); if (q.length > 1000) q.shift(); });
  }
  const mine = ${QUEUE}.splice(0).filter(m => m.eventType === 'dice/roll/fulfilled' && String(m.userId) === String(mb.userId));
  return JSON.parse(JSON.stringify(mine));
})()`;

// Button 0 in the action's row is to-hit, button 1 is damage.
// With a mouse, the dice buttons roll on pointerdown and ignore a plain click().
const click = (which, action) => `(() => {
  const row = [...document.querySelectorAll('.ddbc-combat-attack')].find(r => r.innerText.includes(${JSON.stringify(action)}));
  const b = row?.querySelectorAll('button.integrated-dice__container')[${which}];
  if (!b) return false;
  b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'mouse', button: 0 }));
  return true;
})()`;

// Advantage and disadvantage are in the to-hit button's right-click menu, which resets each time it opens.
const clickWith = (choice, action) => `(async () => {
  const until = async f => { for (let i = 0; i < 40; i++) { const x = f(); if (x) return x; await new Promise(r => setTimeout(r, 25)); } };
  const row = [...document.querySelectorAll('.ddbc-combat-attack')].find(r => r.innerText.includes(${JSON.stringify(action)}));
  const b = row?.querySelectorAll('button.integrated-dice__container')[0];
  if (!b) return false;
  const menu = () => [...document.querySelectorAll('[data-floating-ui-portal]')].find(p => /Roll With/i.test(p.innerText));
  const item = re => [...(menu()?.querySelectorAll('button') ?? [])].find(x => re.test(x.innerText.trim()));
  if (!menu()) b.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }));
  const pick = await until(() => item(/^${choice}$/i));
  if (!pick) throw new Error('no ${choice} option in the roll menu');
  pick.click();
  await new Promise(r => setTimeout(r, 75));
  const roll = item(/^Roll/i);
  if (!roll) throw new Error('no Roll button in the roll menu');
  roll.click();
  await until(() => !menu());
  return true;
})()`;

// Skeletons are the sheet's Extras that are named like A1. Max HP overrides live in characterValues, type 43.
const API = `const token = (await (await fetch('https://auth-service.dndbeyond.com/v1/cobalt-token', { method: 'POST', credentials: 'include' })).json()).token;
  const characterId = Number(location.pathname.match(/characters\\/(\\d+)/)[1]);
  const api = async (path, init = {}) => {
    const r = await fetch('https://character-service.dndbeyond.com/character/v5/' + path, { ...init, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token } });
    if (!r.ok) throw new Error('D&D Beyond said ' + r.status);
    return r.json();
  };`;

async function loadArmy() {
  const extras = await tab.evaluate(`(async () => { ${API}
    const { data: d } = await api('character/' + characterId);
    return d.creatures.map(c => ({ id: c.id, name: c.name, definition: c.definition?.name ?? '', owner: d.name, ownerId: characterId, removed: c.removedHitPoints ?? 0, temp: c.temporaryHitPoints ?? 0,
      max: d.characterValues.find(v => v.typeId === 43 && String(v.valueId) === String(c.id))?.value ?? c.definition.averageHitPoints }));
  })()`);
  // name is the label (A1), full is the name on the sheet (A1 Nosk), kind is skeleton or zombie.
  const army = sortArmy(extras.filter(s => isLabel(s.name) && kindOf(s.definition))
    .map(({ definition, ...s }) => ({ ...s, name: labelOf(s.name), full: s.name, kind: kindOf(definition) })));
  if (!army.length) throw new Error('no skeletons yet: name your Extras A1, A2, B1...');
  return army;
}

const saveHp = skeletons => tab.evaluate(`(async () => { ${API}
  for (const s of ${JSON.stringify(skeletons)})
    await api('creature/hp', { method: 'PUT', body: JSON.stringify({ characterId, id: s.id, removedHitPoints: s.removed, temporaryHitPoints: s.temp }) });
})()`);

const undoStack = []; // each entry is the skeletons as they were before a hurt or heal

async function changeHp(words, change) {
  let parsed;
  if (change === hurt) parsed = splitDamage(words);
  else if (/^-?\d+$/.test(words.at(-1) ?? '')) parsed = { words: words.slice(0, -1), amount: words.at(-1), type: null };
  else throw new Error('heal takes no damage type');
  const typed = int(parsed.amount);
  if (typed < 1) throw new Error('the amount must be 1 or more');
  // Always start from the saved HP, since it can also be edited on the sheet.
  const army = await loadArmy();
  const targets = (await resolve(army, parsed.words)).filter(s => hp(s) > 0);
  if (!targets.length) throw new Error('those are already destroyed');
  const amountFor = s => change === hurt ? damageFor(s.kind, typed, parsed.type) : typed;
  const kinds = [...new Set(targets.map(s => s.kind))];
  if (parsed.type === 'poison') console.log(`  poison: ${kinds.length > 1 ? 'skeletons and zombies are' : kinds[0] + 's are'} immune, nothing changed`);
  else if (parsed.type === 'bludgeoning' && kinds.includes('skeleton')) console.log(`  bludgeoning: skeletons take double, ${typed * 2} each`);
  const before = targets.filter(s => amountFor(s) > 0);
  if (!before.length) return;
  let after = before.map(s => change(s, amountFor(s)));
  // Undead Fortitude: zombies this dropped to 0 roll a CON save, all in one throw.
  const saving = change === hurt ? after.map((s, i) => fortitudeDC(before[i], s, amountFor(before[i]), parsed.type, parsed.crit)) : [];
  const savers = saving.filter(dc => dc !== null).length;
  const fortitude = [];
  if (savers) {
    const dice = await throwDice(savers);
    after = after.map((s, i) => {
      if (saving[i] === null) return s;
      const r = applyFortitude(s, dice.shift(), saving[i]);
      fortitude.push(`${s.full}: Undead Fortitude ${r.total} vs DC ${saving[i]}, ${r.saved ? 'stays up at 1 HP' : 'destroyed'}`);
      return r.s;
    });
  }
  const state = loadConditions(army);
  undoStack.push(undoEntry(before, state, after.filter(s => hp(s) === 0).map(s => s.name)));
  await saveHp(after);
  console.log('  ' + after.map((s, i) => `${s.name} ${hp(before[i])}>${hp(s) || 'DESTROYED'}`).join('   '));
  for (const line of fortitude) console.log('  ' + line);
  await afterDeaths(after.filter(s => hp(s) === 0), state);
  await showArmy();
}

// What undo needs: the skeletons' HP as it was, the conditions of those that died (dying clears them),
// and Nezznar's HP when it changed.
const undoEntry = (skeletons, state, dead, self = null) => ({ skeletons, conditions: condsOf(state, dead), self });

// The dead lose their conditions and get a red ring.
async function afterDeaths(dead, state) {
  if (!dead.length) return;
  for (const s of dead) if (s.full && s.full !== s.name) console.log(`  ${s.full} falls again`);
  state = clearDead(state, dead.map(s => s.name));
  saveConditions(state);
  await syncRings(await loadArmy(), state);
}

async function showArmy() {
  const army = await loadArmy();
  console.log(`\n${grid(army)}\n  ${alive(army).length} of ${army.length} standing`);
}

// --- Your own AC spells ---------------------------------------------------------
// Finds the sheet's own data store, so changes show up at once and are saved by the page itself.
const STORE = `const root = document.querySelector('#character-tools-target');
  const key = root && Object.keys(root).find(k => k.startsWith('__reactContainer'));
  let store; const stack = [key ? root[key].stateNode?.current ?? root[key] : null];
  for (let n = 0; stack.length && !store && n < 60000; n++) {
    const f = stack.pop(); if (!f) continue;
    const p = f.memoizedProps;
    store = [p?.store, p?.value?.store].find(s => typeof s?.dispatch === 'function' && typeof s.getState === 'function');
    stack.push(f.sibling, f.child);
  }
  if (!store) throw new Error('cannot find the sheet data; try reloading the sheet');
  const send = (type, payload) => store.dispatch({ type: 'character.' + type, payload, meta: { commit: { type: 'character.' + type + '_COMMIT' } } });
  const AC_MISC = 3; // D&D Beyond's number for "Additional Misc Bonus"
  const readSelf = () => {
    const c = store.getState().character;
    const misc = c.characterValues.find(v => v.typeId === AC_MISC);
    const wizard = c.classes[0];
    return { misc: { value: misc?.value ?? null, notes: misc?.notes ?? null },
      used: c.spellSlots.map(s => s.used), max: wizard.definition.spellRules.levelSpellSlots[wizard.level],
      ac: Number(document.querySelector('.ddbc-armor-class-box')?.innerText.match(/\\d+/)?.[0]) };
  };`;
const readSelf = () => tab.evaluate(`(async () => { ${STORE} return readSelf(); })()`);

let shieldUp = false; // only for the reminder when you next attack

async function acSpell(key, arg) {
  const spell = AC_SPELLS[key], off = arg?.toLowerCase() === 'off';
  const level = off || !arg ? 1 : int(arg);
  const me = await readSelf();
  const on = isOn(me.misc, spell);
  if (off && !on) throw new Error(`${spell.name} isn't on`);
  if (!off) {
    // Shield again just means the last one ran out. Mage Armor lasts 8 hours, so twice is probably a slip.
    if (on && key === 'mage') throw new Error('Mage Armor is already on; if it ran out, type mage off first');
    if (!me.max[level - 1]) throw new Error(`you have no level ${level} slots`);
    if (me.used[level - 1] >= me.max[level - 1]) throw new Error(`no level ${level} slots left; to use a higher one: ${key} ${level + 1}`);
  }
  const misc = setSpell(me.misc, spell, !off);
  const now = await tab.evaluate(`(async () => { ${STORE}
    ${off ? '' : `send('SPELL_LEVEL_SPELL_SLOTS_SET', { level${level}: ${me.used[level - 1] + 1} });`}
    ${misc === me.misc ? '' : `send('VALUE_SET', { typeId: AC_MISC, value: ${JSON.stringify(misc.value)}, notes: ${JSON.stringify(misc.notes)}, valueId: null, valueTypeId: null, contextId: null, contextTypeId: null, partyId: null });`}
    await new Promise(r => setTimeout(r, 1000));
    return readSelf(); })()`);
  if ((now.misc.value ?? 0) !== (misc.value ?? 0) || (!off && now.used[level - 1] !== me.used[level - 1] + 1)) throw new Error('the sheet did not take the change; check your AC and spell slots');
  if (key === 'shield') shieldUp = !off;
  console.log(`  ${spell.name} ${off ? 'off' : 'cast'}: AC ${now.ac}${off ? '' : `, ${now.max[level - 1] - now.used[level - 1]} of ${now.max[level - 1]} level ${level} slots left`}`);
  if (!off && key === 'shield') console.log('  It ends at the start of your next turn: shield off');
}

// --- Spell builds ---------------------------------------------------------------
const buildFile = new URL('./builds.json', import.meta.url);
const loadBuilds = () => fs.existsSync(buildFile) ? JSON.parse(fs.readFileSync(buildFile, 'utf8')) : {};
const saveBuilds = builds => fs.writeFileSync(buildFile, `{\n${Object.entries(builds).map(([name, spells]) => ` ${JSON.stringify(name)}: [${spells.map(s => JSON.stringify(s)).join(', ')}]`).join(',\n')}\n}\n`);

// The spellbook as D&D Beyond saved it. stale means the open sheet shows something else, e.g. after a change in another tab.
const readBook = () => tab.evaluate(`(async () => { ${API} ${STORE}
  const { data: d } = await api('character/' + characterId);
  const book = d.classSpells.flatMap(c => c.spells.map(s => ({ name: s.definition.name, level: s.definition.level, prepared: s.prepared, always: s.alwaysPrepared,
    spellId: s.definition.id, id: s.id, entityTypeId: s.entityTypeId, characterClassId: c.characterClassId })));
  const ticked = groups => groups.flatMap(c => c.spells).filter(s => s.prepared).map(s => s.id).sort().join();
  const wizard = d.classes[0];
  return { book, limit: wizard.definition.spellRules.levelPreparedSpellMaxes[wizard.level], stale: ticked(d.classSpells) !== ticked(store.getState().character.classSpells) };
})()`);

async function build(words) {
  const { saving, name } = parseBuild(words);
  const builds = loadBuilds();
  if (!saving && name && !Object.hasOwn(builds, name)) throw new Error(`no build called ${name}; you have: ${Object.keys(builds).join(' ') || 'none yet'}`);
  const { book, limit, stale } = await readBook();
  if (stale) throw new Error('the sheet is out of date; close any other sheet tabs, reload it and try again');

  if (!name) {
    const now = matchBuild(builds, book);
    for (const [n, spells] of Object.entries(builds)) console.log(`  ${n}${n === now ? '  <- prepared now' : ''}\n    ${spells.join(', ')}`);
    if (!now) console.log("  what's prepared now isn't a saved build; to keep it: build save NAME");
    return;
  }
  if (saving) {
    const spells = preparedNames(book);
    planBuild(spells, book, limit); // refuses more than the limit
    const verb = Object.hasOwn(builds, name) ? 'replaced' : 'saved';
    saveBuilds({ ...builds, [name]: spells });
    return console.log(`  ${verb} "${name}" with ${spells.length} spells; build ${name} prepares them`);
  }

  const plan = planBuild(builds[name], book, limit);
  if (!plan.off.length && !plan.on.length) return console.log(`  ${name} is already prepared`);
  if (plan.off.length) console.log(`  off: ${listSpells(plan.off)}`);
  if (plan.on.length) console.log(`  on:  ${listSpells(plan.on)}`);
  const now = await swapBuild(builds[name], plan, {
    send: async (s, prepared) => {
      const change = { spellId: s.spellId, characterClassId: s.characterClassId, entityTypeId: s.entityTypeId, id: s.id, prepared };
      await tab.evaluate(`(() => { ${STORE} send('SPELL_PREPARED_SET', ${JSON.stringify(change)}); })()`);
      await sleep(150); // here, because Chrome slows down timers in a page that isn't in view
    },
    read: readBook, // the page changes before D&D Beyond has saved, so ask D&D Beyond
    wait: () => sleep(1000),
  });
  console.log(`  ${preparedNames(now).length} of ${limit} prepared, build ${name}`);
}

// --- Saving throws --------------------------------------------------------------
let lastSave = null;   // { rolls, passed, failed }; passed and failed are missing until the DC is known
let thrown = null;     // { n, die, dice } while waiting for the dice tray

// Loads n dice (d20 or d6) in the sheet's dice tray and throws them once. Uses the tray's own "rolling to" setting.
const THROW = (n, die) => `(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const el = id => document.querySelector('[data-testid="' + id + '"]');
  if (!el('d20')) document.querySelector('.dice-rolling-panel > button')?.click();
  for (let i = 0; i < 30 && !el('d20'); i++) await wait(100);
  if (!el('d20')) return 'cannot open the dice tray on the sheet';
  if (!el('diceClearButton').disabled) { el('diceClearButton').click(); await wait(300); }
  for (let i = 0; i < ${n}; i++) { el('${die}').click(); await wait(15); }
  await wait(300);
  if (el('${die}').dataset.quantity !== '${n}') { el('diceClearButton').click(); return 'the dice tray did not take ${n} dice'; }
  el('diceRollButton').click();
})()`;
const MOST_DICE = 48; // in one throw; tested up to this

async function throwDice(count, die = 'd20') {
  const dice = [];
  await tab.send('Page.bringToFront');
  while (dice.length < count) {
    thrown = { n: Math.min(MOST_DICE, count - dice.length), die, dice: null };
    const problem = await tab.evaluate(THROW(thrown.n, die));
    if (problem) { thrown = null; throw new Error(problem); }
    for (let i = 0; i < 120 && !thrown.dice; i++) await sleep(250);
    const got = thrown.dice;
    thrown = null;
    if (!got) throw new Error('threw the dice but no result came back');
    dice.push(...got);
  }
  return dice;
}

function showSave() {
  const list = rolls => rolls.map(r => `${r.name} ${r.auto ? 'auto' : r.total}`).join('   ') || 'nobody';
  if (!lastSave.failed) return console.log(`  ${list([...lastSave.rolls].sort((a, b) => b.total - a.total))}\n\n  Type dc and the number to beat, like: dc 15`);
  const { passed, failed } = lastSave;
  console.log(`  PASSED ${passed.length}:  ${list(passed)}\n  FAILED ${failed.length}:  ${list(failed)}`);
  if (failed.length) console.log('\n  To hurt only those who failed: hurt failed 28');
}

async function rollSave(words) {
  const ability = (words[0] ?? '').toLowerCase().slice(0, 3);
  if (!(ability in SAVES)) throw new Error('which save? like: save dex 15 A1-A8');
  words = words.slice(1);
  let dc = null, mode;
  if (/^\d+$/.test(words[0])) dc = int(words.shift());
  if (/^(adv|dis)$/i.test(words.at(-1))) mode = words.pop().toLowerCase();
  const army = await loadArmy();
  const who = (await resolve(army, words)).filter(s => hp(s) > 0);
  if (!who.length) throw new Error('those are already destroyed');
  const bonus = s => KINDS[s.kind].saves[ability];
  const sign = n => n < 0 ? String(n) : '+' + n;
  const kinds = [...new Set(who.map(s => s.kind))];
  const shown = kinds.length > 1 ? kinds.map(k => `${k}s ${sign(KINDS[k].saves[ability])}`).join(', ') : sign(KINDS[kinds[0]].saves[ability]);
  // Paralyzed, stunned and unconscious skeletons fail STR and DEX saves without rolling.
  const auto = new Set(autoFails(who.map(s => s.name), loadConditions(army), ability));
  const rollers = who.filter(s => !auto.has(s.name));
  console.log(`  ${ability.toUpperCase()} save ${shown}${dc === null ? '' : `, DC ${dc}`}${mode ? `, ${mode === 'adv' ? 'advantage' : 'disadvantage'}` : ''}: throwing for ${rollers.length}${auto.size ? `, ${auto.size} fail without rolling` : ''}...`);
  const rolls = rollers.length ? rollSaves(rollers, await throwDice(rollers.length * (mode ? 2 : 1)), bonus, mode) : [];
  for (const name of auto) rolls.push({ name, die: null, total: -Infinity, auto: true });
  lastSave = { rolls, ...(dc === null ? {} : splitSaves(rolls, dc)) };
  showSave();
}

// "failed" and "passed" stand for the skeletons in the last save.
function expand(words) {
  return words.flatMap(w => {
    const key = w.toLowerCase();
    if (key !== 'failed' && key !== 'passed') return [w];
    if (!lastSave?.[key]) throw new Error(lastSave ? 'set the DC first, like: dc 15' : 'roll a save first, like: save dex 15 A1-A8');
    if (!lastSave[key].length) throw new Error(`nobody ${key}`);
    return lastSave[key].map(r => r.name);
  });
}

// Targets as typed, plus circle: the skeletons inside the newest circle drawn on the map.
async function resolve(army, words) {
  const names = [];
  for (const w of words) names.push(...(w.toLowerCase() === 'circle' ? await inTheCircle(army) : expand([w])));
  return pick(army, names);
}

// The newest visible circle drawn on the map. Never returns anything hidden by the DM.
const readCircle = `(() => {
  const isMap = s => { const x = s?.getState?.(); return x && typeof x === 'object' && 'game' in x && 'client' in x; };
  if (!isMap(window.__skelMapStore)) {
    // The map's store sits somewhere in React's props and hooks.
    const root = document.querySelector('[data-testid=select-tool]');
    let f = root?.[Object.keys(root).find(k => k.startsWith('__reactFiber'))];
    if (!f) throw new Error('no map showing; is your DM hosting a session?');
    while (f.return) f = f.return;
    const seen = new Set(), stack = [f.stateNode?.current ?? f];
    let found = null;
    const look = (v, depth) => {
      if (found || !v || (typeof v !== 'object' && typeof v !== 'function') || v instanceof Node || v.stateNode || v.containerInfo || seen.has(v) || depth > 5) return;
      seen.add(v);
      if (typeof v.getState === 'function' && typeof v.subscribe === 'function') { if (isMap(v)) found = v; return; }
      if (typeof v === 'function') return;
      for (const k of Object.keys(v).slice(0, 300)) if (k !== 'scenarios') try { look(v[k], depth + 1); } catch {}
    };
    while (stack.length && !found) {
      const x = stack.pop();
      for (let h = x.memoizedState; h && typeof h === 'object' && 'next' in h; h = h.next) look(h.memoizedState, 0);
      look(x.memoizedProps, 0);
      if (x.sibling) stack.push(x.sibling);
      if (x.child) stack.push(x.child);
    }
    window.__skelMapStore = found;
  }
  const st = window.__skelMapStore?.getState();
  const o = st?.game?.overlays;
  if (!o) throw new Error("cannot read the map's drawings");
  const all = o.entities ?? o;
  const ids = Array.isArray(o.ids) ? o.ids : Object.keys(all);
  const c = ids.map(id => all[id]).filter(v => v && v.type === 'circle' && v.hidden === false).at(-1);
  return c ? { x: c.position[0], y: c.position[1], size: c.size } : null;
})()`;
const CIRCLE_RADIUS = 1; // an overlay's size is its radius in map units (measured against a screenshot)

async function inTheCircle(army) {
  const map = await findMap();
  try {
    const c = await map.evaluate(readCircle);
    if (!c) throw new Error('draw a circle on the map first');
    const { tokens } = await map.evaluate(readMap(army[0].ownerId));
    const inside = army.filter(s => tokens[s.id] && hp(s) > 0 && inCircle(tokens[s.id], { x: c.x, y: c.y, r: c.size * CIRCLE_RADIUS })).map(s => s.name);
    if (!inside.length) throw new Error('none of your skeletons are inside the circle');
    console.log(`  in the circle: ${inside.join(' ')}`);
    return inside;
  } finally { map.close(); }
}

// --- Maps VTT -----------------------------------------------------------------
async function findMap() {
  const gameId = await tab.evaluate(`${BROKER}.gameId`);
  // The map can be in a second browser, so the sheet stays in view. Otherwise use the sheet's browser.
  let t;
  for (const port of [opt['map-port'], opt.port]) {
    const tabs = await fetch(`http://localhost:${port}/json/list`).then(r => r.json()).catch(() => []);
    if (t = tabs.find(t => t.type === 'page' && t.url.includes(`dndbeyond.com/games/${gameId}`))) break;
  }
  if (!t) throw new Error(`open the map first: https://www.dndbeyond.com/games/${gameId}`);
  return connect(t.webSocketDebuggerUrl);
}

// The map is drawn on a canvas, so the tokens are read from React's state. That state also holds
// everything the DM has hidden: return only this character and its own companions, never anything else.
const readMap = ownerId => `(() => {
  const root = document.querySelector('[data-testid=select-tool]');
  let f = root?.[Object.keys(root).find(k => k.startsWith('__reactFiber'))];
  if (!f) throw new Error('no map showing; is your DM hosting a session?');
  while (f.return) f = f.return;
  let me = null; // the player's own character
  const tokens = {}, rings = {}, scales = new Set(), seen = new Set(), stack = [f.stateNode?.current ?? f];
  const look = (v, depth) => {
    if (!v || typeof v !== 'object' || v instanceof Node || v.stateNode || v.containerInfo || seen.has(v) || depth > 5) return;
    seen.add(v);
    if ('entityId' in v && 'position' in v) {
      if (v.type === 'CHARACTER' && Number(v.entityId) === ${ownerId}) me = { x: v.position[0], y: v.position[1] };
      if (v.type === 'COMPANION' && Number(v.ownerCharacterId) === ${ownerId}) {
        tokens[v.entityId] = { x: v.position[0], y: v.position[1] };
        rings[v.entityId] = v.borderColor ?? null;
      }
      return;
    }
    if (typeof v.tokenScale === 'number') scales.add(v.tokenScale);
    // "scenarios" is the catalogue of other maps
    for (const k of Object.keys(v).slice(0, 1000)) if (k !== 'scenarios') try { look(v[k], depth + 1); } catch {}
  };
  while (stack.length) {
    const x = stack.pop();
    for (let h = x.memoizedState; h && typeof h === 'object' && 'next' in h; h = h.next) look(h.memoizedState, 0);
    look(x.memoizedProps, 1);
    if (x.sibling) stack.push(x.sibling);
    if (x.child) stack.push(x.child);
  }
  return { me, tokens, rings, scales: [...scales] };
})()`;

// Presses + beside one skeleton in the Token Browser's Companions list. Names there end in * once customized.
const addToken = (name, owner) => `(async () => {
  const until = async f => { for (let i = 0; i < 60; i++) { const x = f(); if (x) return x; await new Promise(r => setTimeout(r, 100)); } };
  const el = id => document.querySelector('[data-testid="' + id + '"]');
  if (!el('token-browser-companions-tab')) el('token-browser-button')?.click();
  const list = await until(() => el('token-browser-companions-tab'));
  if (!list) throw new Error('cannot open the Token Browser; is your DM hosting a session?');
  if (!list.className.includes('active')) list.click();
  const plus = '[data-testid="token-browser-item-add-button"]';
  const find = () => [...document.querySelectorAll(plus)].filter(b => {
    let row = b;
    while (row.parentElement?.querySelectorAll(plus).length === 1) row = row.parentElement;
    const lines = row.innerText.split('\\n').map(x => x.trim().replace(/\\*$/, ''));
    return lines.includes(${JSON.stringify(name)}) && lines.includes(${JSON.stringify(owner)});
  });
  await until(() => find().length);
  if (find().length !== 1) throw new Error('found ' + find().length + ' entries for ${name} in Companions; try reloading the map');
  find()[0].click();
})()`;

async function placeOnMap(words) {
  const chosen = pick(await loadArmy(), words).filter(s => hp(s) > 0);
  const map = await findMap();
  try {
    const placed = async () => new Set(Object.keys((await map.evaluate(readMap(chosen[0]?.ownerId ?? 0))).tokens));
    const already = await placed();
    const todo = chosen.filter(s => !already.has(String(s.id)));
    if (!todo.length) return console.log('  nothing to add: they are already on the map or destroyed');
    await map.send('Page.bringToFront');
    const { me } = await map.evaluate(readMap(todo[0].ownerId));
    if (me) await centerOn(map, me);
    for (const s of todo) {
      await map.evaluate(addToken(s.full, s.owner));
      let ok = false;
      for (let i = 0; i < 20 && !ok; i++) { await sleep(250); ok = (await placed()).has(String(s.id)); }
      if (!ok) throw new Error(`pressed + for ${s.name} but it did not appear, so stopping`);
      console.log(`  placed ${s.name}`);
    }
    console.log(`  ${todo.length} added, ${chosen.length - todo.length} already there`);
  } finally { map.close(); }
}

// New tokens land where the view is centered. Under fog of war a player can't click tokens outside the cleared
// area, so center the view on your own token first: then new ones land beside you, where guard can reach them.
async function centerOn(map, p) {
  const mouse = mouseOn(map), held = { button: 'left', buttons: 1 };
  const [w, h] = await map.evaluate('[innerWidth, innerHeight]');
  const mid = { x: w / 2, y: h / 2 };
  for (let tries = 0; tries < 6; tries++) {
    const view = await map.evaluate(VIEW);
    if (!view) return;
    const dx = mid.x - (view.x + p.x * view.unit), dy = mid.y - (view.y - p.y * view.unit);
    if (Math.hypot(dx, dy) < 5) return;
    // Drag with the pan tool, a third of the screen at most, around the middle so both ends stay on the map.
    const step = { x: Math.max(-w / 3, Math.min(w / 3, dx)), y: Math.max(-h / 3, Math.min(h / 3, dy)) };
    const from = { x: mid.x - step.x / 2, y: mid.y - step.y / 2 };
    await map.evaluate(`document.querySelector('[data-testid=pan-tool]')?.click()`); await sleep(200);
    await mouse('mouseMoved', from); await mouse('mousePressed', from, { ...held, clickCount: 1 });
    for (let i = 1; i <= 10; i++) { await mouse('mouseMoved', { x: from.x + step.x * i / 10, y: from.y + step.y * i / 10 }, held); await sleep(25); }
    await mouse('mouseReleased', { x: from.x + step.x, y: from.y + step.y }, LEFT); await sleep(300);
    await map.evaluate(`document.querySelector('[data-testid=select-tool]')?.click()`); await sleep(200);
  }
}

// Where the map's origin is on screen, and pixels per map unit. The page doesn't expose its camera, so this
// watches one redraw and reads the position of the map's background, which is the farthest thing drawn.
const VIEW = `(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const tool = document.querySelector('[data-testid=select-tool]');
  const canvas = [...document.querySelectorAll('canvas')].find(c => c.dataset.engine);
  const gl = canvas?.getContext('webgl2');
  if (!gl) return null;
  let far = null;
  let seen = false;
  const look = () => {
    // Only the first thing drawn in each redraw: asking the graphics card about all of them takes a minute.
    if (seen) return;
    seen = true;
    queueMicrotask(() => { seen = false; });
    const p = gl.getParameter(gl.CURRENT_PROGRAM);
    const read = name => { const l = p && gl.getUniformLocation(p, name); return l && gl.getUniform(p, l); };
    const m = read('modelViewMatrix'), proj = read('projectionMatrix');
    if (m && proj && m[0] === 1 && m[5] === 1 && (!far || m[14] <= far.z)) far = { z: m[14], x: m[12], y: m[13], px: proj[0], py: proj[5] };
  };
  const draws = ['drawElements', 'drawArrays', 'drawElementsInstanced'];
  for (const k of draws) { const real = gl[k]; gl[k] = function (...a) { look(); return real.apply(gl, a); }; }
  try {
    // The map only redraws when something changes, and the select tool is a toggle: leave it on.
    document.querySelector('[data-dd-action-name="Reset Zoom"]').click();
    if (/__active/.test(tool.className)) { tool.click(); await wait(300); }
    tool.click();
    await wait(1000);
  } finally { for (const k of draws) delete gl[k]; }
  if (!far) return null;
  const b = canvas.getBoundingClientRect(), unit = far.px * b.width / 2;
  return { x: b.x + b.width / 2 + far.x * unit, y: b.y + b.height / 2 - far.y * unit, unit };
})()`;

// Saved arrangements: { name: { scale, spots: { A1: { x, y } } } }. They only make sense on the map they were saved on.
const layoutFile = new URL('./layouts.json', import.meta.url);
const loadLayouts = () => fs.existsSync(layoutFile) ? JSON.parse(fs.readFileSync(layoutFile, 'utf8')) : {};

async function saveLayout(name) {
  // Short names would look like squads.
  if (!/^[a-z][a-z0-9]{2,}$/.test(name ?? '') || ['all', 'save'].includes(name)) throw new Error('give it a name of 3 or more letters, like: form save keep');
  const army = await loadArmy();
  const map = await findMap();
  try {
    const { tokens, scales } = await map.evaluate(readMap(army[0].ownerId));
    if (scales.length !== 1) throw new Error('cannot tell the size of this map\'s squares');
    const placed = sortArmy(army).filter(s => tokens[s.id]);
    if (!placed.length) throw new Error('no skeletons on the map');
    const layouts = loadLayouts();
    const verb = layouts[name] ? 'replaced' : 'saved';
    layouts[name] = { scale: scales[0], spots: Object.fromEntries(placed.map(s => [s.name, tokens[s.id]])) };
    fs.writeFileSync(layoutFile, JSON.stringify(layouts, null, 1) + '\n');
    console.log(`  ${verb} "${name}" with ${placed.length} skeletons; form ${name} puts them back`);
  } finally { map.close(); }
}

const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 0.05;
let lastSpots = null; // where skeletons were before the last move or form: { scale, chosen, spots }

async function readSpots(map, chosen) {
  const { me, tokens, scales } = await map.evaluate(readMap(chosen[0].ownerId));
  if (scales.length !== 1) throw new Error('cannot tell the size of this map\'s squares');
  const missing = chosen.filter(s => !tokens[s.id]);
  if (missing.length) throw new Error(`not on the map yet: ${missing.map(s => s.name).join(' ')} (use the map command)`);
  // --square overrides the size of one square in map units, for maps where tokenScale * 10 doesn't match the grid.
  return { me, tokens, scale: scales[0], square: opt.square ? Number(opt.square) : scales[0] * 10 };
}

// Drags each skeleton to its spot, checking its name first. Returns how many moved.
// Turns map points into screen points. If any of points is hidden, lays the page out larger for a moment;
// that ends by itself when we disconnect from the tab.
async function screenFor(map, points) {
  let view;
  const screen = p => ({ x: view.x + p.x * view.unit, y: view.y - p.y * view.unit });
  const measure = async () => { view = await map.evaluate(VIEW); if (!view) throw new Error('cannot tell where the map is on screen; reload the map and try again'); };
  const onMap = p => map.evaluate(`document.elementFromPoint(${p.x}, ${p.y})?.tagName === 'CANVAS'`);
  const allVisible = async () => { for (const p of points) if (!await onMap(screen(p))) return false; return true; };
  await measure();
  if (!await allVisible()) {
    const resize = k => map.send('Emulation.setDeviceMetricsOverride', { width: Math.round(1600 * k), height: Math.round(1100 * k), deviceScaleFactor: 0, mobile: false });
    await resize(1); await sleep(1000);
    const w = await map.evaluate('innerWidth');
    if (w < 1500) { await resize(1600 / w); await sleep(1000); }
    await measure();
  }
  return { screen, onMap };
}

const mouseOn = map => (type, p, extra = {}) => map.send('Input.dispatchMouseEvent', { type, ...p, ...extra });
const LEFT = { button: 'left', clickCount: 1 };
// The name at the top of the selected token's menu.
const menuName = map => map.evaluate(`(() => { let p = document.querySelector('[data-testid=edit-name-button]'); while (p && !p.innerText.trim()) p = p.parentElement; return p?.innerText.trim().split('\\n')[0].replace(/\\*$/, '') ?? ''; })()`);

async function dragTo(map, chosen, spots, tokens, square, { swap = false } = {}) {
  const read = () => map.evaluate(readMap(chosen[0].ownerId));
  lastSpots = { scale: square / 10, chosen, spots: chosen.map(s => tokens[s.id]) };
  await map.send('Page.bringToFront');
  const mouse = mouseOn(map), left = LEFT;
  const todo = chosen.map((s, i) => ({ s, to: spots[i] })).filter(({ s, to }) => !near(tokens[s.id], to));
  const { screen, onMap } = await screenFor(map, todo.flatMap(({ s, to }) => [tokens[s.id], to]));
  let moved = 0;
  while (todo.length) {
    // Move one whose spot is free first, so two tokens never stack up.
    const free = t => !todo.some(o => o !== t && near(tokens[o.s.id], t.to));
    const clear = t => !todo.some(o => o !== t && Math.hypot(tokens[o.s.id].x - t.to.x, tokens[o.s.id].y - t.to.y) < square * 0.85);
    const roomy = todo.findIndex(clear); // better not to cover half of one that moves later
    const next = roomy >= 0 ? roomy : todo.findIndex(free);
    if (next < 0) throw new Error('they are in each other\'s way; drag one aside and try again');
    let { s, to } = todo[next];
    const from = screen(tokens[s.id]);
    let dest = screen(to);
    if (!await onMap(from) || !await onMap(dest)) throw new Error(`${s.name} or its new spot is off the screen or behind a panel`);
    // Select it and check the name in its menu before dragging, so nobody else's token gets moved.
    await mouse('mouseMoved', from); await sleep(80);
    await mouse('mousePressed', from, left); await mouse('mouseReleased', from, left); await sleep(350);
    // The token may show the bare label or the full name.
    const title = labelOf(await menuName(map));
    if (title !== s.name) {
      // D&D Beyond sometimes puts two new tokens on one square. If the top one is also ours to move, move it first.
      const top = todo.find(o => o.s.name === title && near(tokens[o.s.id], tokens[s.id]) && free(o));
      if (top) { ({ s, to } = top); dest = screen(to); }
      // With swap (guard: any skeleton may take any spot), a stacked one of ours on top takes this spot and gives it its own.
      else if (swap) {
        const over = todo.find(o => o.s.name === title && Math.hypot(tokens[o.s.id].x - tokens[s.id].x, tokens[o.s.id].y - tokens[s.id].y) < square);
        if (over) { const mine = todo[next]; [over.to, mine.to] = [mine.to, over.to]; s = over.s; }
      }
    }
    // Don't check the destination again here: the token's own menu may cover it until the drag starts.
    if (title !== s.name) throw new Error(`expected ${s.name} at its spot but something else is there, so stopping`);
    await mouse('mousePressed', from, { ...left, buttons: 1 }); await sleep(60);
    for (let i = 1; i <= 6; i++) { await mouse('mouseMoved', { x: from.x + (dest.x - from.x) * i / 6, y: from.y + (dest.y - from.y) * i / 6 }, { button: 'left', buttons: 1 }); await sleep(25); }
    await mouse('mouseReleased', dest, left);
    let ok = false;
    for (let i = 0; i < 12 && !ok; i++) { await sleep(150); ({ tokens } = await read()); ok = near(tokens[s.id], to); }
    if (!ok) throw new Error(`${s.name} did not land where expected, so stopping`);
    todo.splice(todo.findIndex(t => t.s === s), 1);
    moved++;
  }
  return moved;
}

async function move(words) {
  const back = words.length === 1 && words[0].toLowerCase() === 'back';
  if (back && !lastSpots) throw new Error('nothing to move back');
  const plan = back ? null : parseMove(words);
  const chosen = back ? lastSpots.chosen : pick(await loadArmy(), plan.who).filter(s => hp(s) > 0);
  if (!chosen.length) throw new Error('those are all destroyed');
  const map = await findMap();
  try {
    const { tokens, scale, square } = await readSpots(map, chosen);
    if (back && Math.abs(lastSpots.scale - scale) > 1e-6) throw new Error('that was on a different map');
    const spots = back ? lastSpots.spots : chosen.map(s => ({ x: tokens[s.id].x + plan.right * square, y: tokens[s.id].y + plan.up * square }));
    // Only your own tokens can be checked. Never mention others here: they may be hidden by the DM.
    const moving = new Set(chosen.map(s => String(s.id)));
    const names = new Map((await loadArmy()).map(s => [String(s.id), s.name]));
    const inWay = Object.keys(tokens).filter(id => !moving.has(id) && spots.some(p => Math.hypot(p.x - tokens[id].x, p.y - tokens[id].y) < square * 0.5));
    if (inWay.length) throw new Error(`in the way: ${inWay.map(id => names.get(id) ?? 'your familiar').join(' ')}; nobody moved`);
    const moved = await dragTo(map, chosen, spots, tokens, square);
    const feet = back ? 0 : Math.max(Math.abs(plan.right), Math.abs(plan.up)) * 5;
    console.log(back ? `  moved ${moved} back` : `  moved ${moved}: ${feet} feet${feet > 30 ? ' (their speed is 30, so more than one move)' : ''}`);
  } finally { map.close(); }
}

async function guard(words) {
  const chosen = pick(await loadArmy(), words.length ? words : ['all']).filter(s => hp(s) > 0);
  if (!chosen.length) throw new Error('those are all destroyed');
  const map = await findMap();
  try {
    const { me, tokens, square } = await readSpots(map, chosen);
    if (!me) throw new Error('your own character is not on the map');
    const going = new Set(chosen.map(s => String(s.id)));
    const taken = Object.keys(tokens).filter(id => !going.has(id)).map(id => tokens[id]);
    const moved = await dragTo(map, chosen, guardSpots(me, chosen.map(s => tokens[s.id]), taken, square), tokens, square, { swap: true });
    console.log(`  ${chosen.length} skeletons around you (${moved} moved)`);
  } finally { map.close(); }
}

async function formUp(words) {
  if (words[0]?.toLowerCase() === 'save') return saveLayout(words[1]?.toLowerCase());
  const layoutName = words.length === 1 ? words[0].toLowerCase() : '';
  const layouts = loadLayouts();
  const layout = Object.hasOwn(layouts, layoutName) ? layouts[layoutName] : null;
  if (!layout && /^[a-z]{3,}$/.test(layoutName) && layoutName !== 'all') throw new Error(`no arrangement called ${layoutName}; saved: ${Object.keys(layouts).join(' ') || 'none'}`);
  if (layout) words = ['all'];
  let perRow = 5;
  if (words.length > 1 && /^\d+$/.test(words.at(-1))) perRow = int(words.at(-1)), words = words.slice(0, -1);
  if (perRow < 1) throw new Error('rows need at least 1 skeleton');
  const chosen = pick(await loadArmy(), words).filter(s => hp(s) > 0 && (!layout || layout.spots[s.name]));
  if (!chosen.length) throw new Error('those are all destroyed');
  const map = await findMap();
  try {
    const { tokens, scale, square } = await readSpots(map, chosen);
    if (layout && Math.abs(layout.scale - scale) > 1e-6) throw new Error(`"${layoutName}" was saved on a different map`);
    const spots = layout ? chosen.map(s => layout.spots[s.name]) : formation(tokens[chosen[0].id], chosen.length, perRow, square);
    const moved = await dragTo(map, chosen, spots, tokens, square);
    console.log(`  in formation: ${chosen.length} skeletons, ${layout ? `"${layoutName}"` : `rows of ${perRow}`} (${moved} moved)`);
  } finally { map.close(); }
}

// --- Conditions and rings ---------------------------------------------------------
// D&D Beyond can't store conditions on Extras, so they live here: { conditions: { A1: ['prone'] }, rings: { A1: 'yellow' } }.
// rings are the ring colors this program put on the map, so it never takes off one the user set by hand.
const condFile = new URL('./conditions.json', import.meta.url);
function loadConditions(army) {
  const saved = fs.existsSync(condFile) ? JSON.parse(fs.readFileSync(condFile, 'utf8')) : {};
  const names = new Set(army.map(s => s.name));
  const keep = o => Object.fromEntries(Object.entries(o ?? {}).filter(([n]) => names.has(n)));
  return { conditions: keep(saved.conditions), rings: keep(saved.rings) };
}
const saveConditions = state => fs.writeFileSync(condFile, JSON.stringify(state, null, 1) + '\n');

// A token's menu stays open after Escape and can cover the next token. Clicking an empty bit of map closes it.
async function closeMenu(map) {
  const mouse = mouseOn(map);
  for (let i = 0; i < 3 && await menuName(map); i++) {
    const p = await map.evaluate(`(() => { for (let y = 120 + ${i} * 40; y < 500; y += 20) for (const x of [innerWidth / 2, innerWidth * 0.3, innerWidth * 0.7]) if (document.elementFromPoint(x, y)?.tagName === 'CANVAS') return { x, y }; })()`);
    if (!p) return;
    await mouse('mouseMoved', p); await sleep(80);
    await mouse('mousePressed', p, LEFT); await mouse('mouseReleased', p, LEFT); await sleep(400);
  }
}

// Puts one ring on a token, or takes it off (color null). Checks the name in its menu first.
async function setRing(map, s, at, color) {
  const mouse = mouseOn(map);
  if (labelOf(await menuName(map)) !== s.name) await closeMenu(map);
  for (let i = 0; i < 3 && labelOf(await menuName(map)) !== s.name; i++) {
    await mouse('mouseMoved', at); await sleep(80);
    await mouse('mousePressed', at, LEFT); await mouse('mouseReleased', at, LEFT); await sleep(600);
  }
  // Don't say what was selected instead: it could be something the DM hid.
  if (labelOf(await menuName(map)) !== s.name) throw new Error('could not select it');
  const label = color ? `Add a ${color} ring to the token` : 'Remove the color ring from the token';
  const p = await map.evaluate(`(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    [...document.querySelectorAll('button,[role=button]')].find(b => (b.getAttribute('aria-label') || b.innerText || '').trim() === 'Ring')?.click();
    for (let i = 0; i < 20; i++) {
      const b = [...document.querySelectorAll('button')].find(b => b.getAttribute('aria-label') === ${JSON.stringify(label)});
      if (b) { const q = b.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; }
      await wait(100);
    }
  })()`);
  if (!p) throw new Error('could not open its Ring menu');
  await mouse('mouseMoved', p); await sleep(80);
  await mouse('mousePressed', p, LEFT); await mouse('mouseReleased', p, LEFT); await sleep(300);
  await closeMenu(map);
}

// Makes the rings on the map match the conditions and HP. Returns the state with the rings it set.
async function syncRings(army, state, say = false) {
  let map;
  try { map = await findMap(); } catch {
    console.log("  conditions saved; the map isn't open, so rings weren't changed (type rings later)");
    return state;
  }
  const rings = { ...state.rings }, done = [], failed = [];
  try {
    if (!army.length) return state;
    const read = () => map.evaluate(readMap(army[0].ownerId));
    const { tokens, rings: now } = await read();
    const placed = army.filter(s => tokens[s.id]);
    const plan = ringPlan(army.map(s => ({ name: s.name, dead: hp(s) === 0 })), state, Object.fromEntries(placed.map(s => [s.name, now[s.id]])));
    const missing = army.filter(s => !tokens[s.id] && (hp(s) === 0 || state.conditions[s.name]?.length)).map(s => s.name);
    if (missing.length) console.log(`  not on the map: ${missing.join(' ')}`);
    if (!plan.length) { if (say) console.log('  the rings already match'); return state; }
    const byName = new Map(army.map(s => [s.name, s]));
    await map.send('Page.bringToFront');
    await closeMenu(map);
    const { screen } = await screenFor(map, plan.map(c => tokens[byName.get(c.name).id]));
    for (const { name, color } of plan) {
      const s = byName.get(name);
      try {
        await setRing(map, s, screen(tokens[s.id]), color);
        let ok = false;
        for (let i = 0; i < 10 && !ok; i++) { await sleep(150); ok = ((await read()).rings[s.id] ?? null) === color; }
        // A new ring is recorded even if it hasn't shown yet, and one being taken off stays recorded until it's gone,
        // so the next rings can always finish the job.
        if (color) rings[name] = color; else if (ok) delete rings[name];
        if (!ok) throw new Error('the ring did not change in time');
        done.push(`${name} ${color ?? 'no ring'}`);
        console.log(`  ring: ${name} ${color ?? 'off'}`);
      } catch (e) { failed.push(`${name} (${e.message})`); }
    }
  } catch (e) {
    // HP and conditions are already saved, so don't let this look like the whole command failed.
    console.log(`  conditions saved; rings not changed (${e.message}); type rings later`);
  } finally { map.close(); }
  const after = { ...state, rings };
  saveConditions(after);
  if (failed.length) console.log(`  rings not changed: ${failed.join(', ')}; type rings to try again`);
  return after;
}

function listConditions(state) {
  const by = {};
  for (const [name, conds] of Object.entries(state.conditions)) for (const c of conds) (by[c] ??= []).push(name);
  const names = Object.keys(by);
  if (!names.length) return console.log('  nobody has a condition');
  const order = n => sortArmy(n.map(name => ({ name }))).map(s => s.name).join(' ');
  for (const c of names.sort()) console.log(`  ${c}: ${order(by[c])}`);
}

async function cond(words) {
  const parsed = parseCond(words);
  const army = await loadArmy();
  let state = loadConditions(army);
  if (!parsed) return listConditions(state);
  const chosen = (await resolve(army, parsed.who)).filter(s => parsed.off || hp(s) > 0);
  if (!chosen.length) throw new Error('those are already destroyed');
  let names = chosen.map(s => s.name);
  if (parsed.off) {
    names = names.filter(n => parsed.cond ? state.conditions[n]?.includes(parsed.cond) : state.conditions[n]?.length);
    if (!names.length) return console.log(`  nobody there has ${parsed.cond ?? 'a condition'}`);
  }
  state = parsed.off ? clearCond(state, names, parsed.cond) : addCond(state, names, parsed.cond);
  saveConditions(state);
  if (parsed.off) console.log(`  cleared ${parsed.cond ?? 'all conditions'} from ${names.join(' ')}`);
  else console.log(`  ${parsed.cond}: ${names.join(' ')}`);
  await syncRings(army, state);
}

// --- Healing yourself --------------------------------------------------------------
// Nezznar's HP and Hit Dice as D&D Beyond saved them. Max HP is only worked out by the page, so it's read from there.
// shortRest lists anything a Short Rest would reset; that's the only way the sheet marks Hit Dice used.
const readMe = async () => {
  const me = await tab.evaluate(`(async () => { ${API}
    const { data: d } = await api('character/' + characterId);
    const text = document.querySelector('.ct-quick-info__health')?.innerText ?? '';
    const used = [], seen = new Set();
    const walk = (v, depth) => { if (!v || typeof v !== 'object' || depth > 6 || seen.has(v)) return; seen.add(v);
      if (v.limitedUse?.resetType === 1 && v.limitedUse.numberUsed > 0) used.push(v.name ?? v.definition?.name ?? 'something');
      for (const k of Object.keys(v)) walk(v[k], depth + 1); };
    walk(d, 0);
    const c = d.classes[0];
    return { removed: d.removedHitPoints ?? 0, temp: d.temporaryHitPoints ?? 0, max: Number(text.match(/MAX\\s+(?:Max hit points\\s+)?(\\d+)/)?.[1]),
      level: c.level, classId: c.id, hitDiceUsed: c.hitDiceUsed ?? 0, shortRest: used };
  })()`);
  if (!me.max) throw new Error("cannot read your max HP; show the sheet's main view");
  return { ...me, hp: Math.max(0, me.max - me.removed) };
};
const savedMe = () => tab.evaluate(`(async () => { ${API} const { data: d } = await api('character/' + characterId); return { removed: d.removedHitPoints ?? 0, hitDiceUsed: d.classes[0].hitDiceUsed ?? 0 }; })()`);
async function confirm(check, what) {
  for (let i = 0; i < 20; i++) { await sleep(300); if (check(await savedMe())) return; }
  throw new Error(`D&D Beyond did not save ${what}; check the sheet`);
}
async function setSelfHp({ removed, temp }) {
  await tab.evaluate(`(async () => { ${STORE} send('HIT_POINTS_SET', { removedHitPoints: ${removed}, temporaryHitPoints: ${temp} }); })()`);
  await confirm(d => d.removed === removed, 'your HP');
}
async function setHitDiceUsed(classId, n) {
  await tab.evaluate(`(async () => { ${STORE} store.dispatch({ type: 'character.SHORT_REST', payload: { classHitDiceUsed: { ${classId}: ${n} }, resetMaxHpModifier: false }, meta: {} }); })()`);
  await confirm(d => d.hitDiceUsed === n, 'your Hit Dice');
}

function oneSkeleton(army, words, example) {
  const chosen = words.length === 1 ? pick(army, words) : [];
  if (chosen.length !== 1) throw new Error(`name one skeleton, like: ${example}`);
  if (hp(chosen[0]) === 0) throw new Error(`${chosen[0].name} is already destroyed`);
  return chosen[0];
}

// Harvest Undead: one skeleton drops to 0 and Nezznar heals the wizard level. Only while Bloodied.
async function harvest(words) {
  const army = await loadArmy();
  const s = oneSkeleton(army, words, 'harvest A7');
  const me = await readMe();
  if (!bloodied(me)) throw new Error(`you aren't Bloodied (${me.hp} of ${me.max})`);
  const state = loadConditions(army);
  undoStack.push(undoEntry([s], state, [s.name], { removed: me.removed, temp: me.temp, hp: me.hp }));
  const dead = { ...s, removed: s.max, temp: 0 };
  await saveHp([dead]);
  const now = heals(me.hp, me.max, me.level);
  await setSelfHp({ removed: me.max - now, temp: me.temp });
  console.log(`  ${s.name} destroyed; you heal ${me.level}: ${me.hp} > ${now} of ${me.max}`);
  await afterDeaths([dead], state);
  await showArmy();
}

// After a necromancy spell from a slot: Life Manipulation heals Nezznar with up to 2 Hit Dice,
// and Undead Vitality heals the most hurt skeleton within 60 feet (or the one named).
async function cast(words) {
  if (!/^[1-9]$/.test(words[0] ?? '') || words.length > 2) throw new Error('which slot level? like: cast 5 (or cast 5 A3)');
  const slot = int(words[0]);
  const army = await loadArmy();
  let target = words[1] ? oneSkeleton(army, words.slice(1), 'cast 5 A3') : null;
  const me = await readMe();
  const parts = [];
  const n = hitDiceToRoll(me.level, me.hitDiceUsed);
  if (!n) parts.push('no Hit Dice left, so no Life Manipulation');
  else if (me.shortRest.length) parts.push(`Life Manipulation skipped: marking Hit Dice would also reset ${me.shortRest.join(', ')}; do it in the Short Rest window`);
  else {
    const dice = await throwDice(n, 'd6');
    const total = dice.reduce((a, b) => a + b, 0) + slot;
    const now = heals(me.hp, me.max, total);
    await setSelfHp({ removed: me.max - now, temp: me.temp });
    await setHitDiceUsed(me.classId, me.hitDiceUsed + n);
    parts.push(`Life Manipulation: ${dice.join('+')}+${slot} = ${total}, you ${me.hp} > ${now} of ${me.max}, ${n} Hit ${n === 1 ? 'Die' : 'Dice'} used (${me.level - me.hitDiceUsed - n} left)`);
  }
  if (!target) {
    let map = null;
    try { map = await findMap(); } catch { parts.push("Undead Vitality: the map isn't open; name one: cast " + slot + ' A3'); }
    if (map) try {
      const { me: spot, tokens, scales } = await map.evaluate(readMap(army[0].ownerId));
      if (!spot || scales.length !== 1) parts.push(`Undead Vitality: ${spot ? "can't tell the map's square size" : "you aren't on the map"}; name one: cast ${slot} A3`);
      else {
        const spots = Object.fromEntries(army.filter(s => tokens[s.id]).map(s => [s.name, tokens[s.id]]));
        const name = vitalityTarget(army.map(s => ({ name: s.name, hp: hp(s), max: s.max })), spot, spots, scales[0] * 10);
        target = name && army.find(s => s.name === name);
        if (!target) parts.push('Undead Vitality: no hurt skeleton within 60 feet');
      }
    } catch (e) {
      // Life Manipulation already happened: report it, or the user may cast again.
      parts.push(`Undead Vitality: ${e.message}; name one: cast ${slot} A3`);
    } finally { map.close(); }
  }
  if (target) {
    const healed = heal(target, slot + me.level);
    await saveHp([healed]);
    parts.push(`Undead Vitality: ${target.name} ${hp(target)} > ${hp(healed)}`);
  }
  console.log('  ' + parts.join('\n  '));
}

async function undo() {
  if (!undoStack.length) throw new Error('nothing to undo');
  const { skeletons, conditions, self } = undoStack.at(-1);
  await saveHp(skeletons);
  if (self) await setSelfHp(self);
  undoStack.pop();
  const army = await loadArmy();
  const state = restoreConds(loadConditions(army), conditions);
  saveConditions(state);
  console.log(`  restored ${skeletons.map(s => `${s.name} ${hp(s)}`).join('   ')}${self ? `; you ${self.hp}` : ''}`);
  await syncRings(army, state);
  return showArmy();
}

// --- Output -----------------------------------------------------------------
// Skeletons use rules (which the options can change); zombies use ZOMBIE, with the same AC and necrotic.
const unitRules = unit => unit === 'zombie' ? { ac: rules.ac, hitBonus: ZOMBIE.hitBonus, dmgBonus: ZOMBIE.dmgBonus, necrotic: rules.necrotic } : rules;
const ACTION = { skeleton: opt.action, zombie: opt['slam-action'] };
const unitOf = action => action === opt['slam-action'] ? 'zombie' : action === opt.action ? 'skeleton' : null;

function report(list = true) {
  lastRoll = 0;
  const s = summarize(volley, unitRules(volley.unit));
  if (!s.attacks && !s.rolled) return console.log('  (no rolls yet)');
  if (list && s.attacks && !s.rolled) {
    console.log('\n  TO HIT   COUNT   DAMAGE ROLLS');
    for (const r of toHitRows(volley, unitRules(volley.unit).hitBonus))
      console.log(`  ${r.label.padStart(6)}   ${String(r.count).padStart(5)}   ${String(r.damageRolls ?? 'miss').padStart(12)}`);
    if (s.hits === null) console.log('\n  Type dmg and the lowest number that hits, like: dmg 13');
    if (volley.unit === 'zombie') console.log('  Grapple or shove instead: the target makes a STR or DEX save against DC 11.');
  }
  if (s.hits !== null && s.attacks)
    console.log(`\n  AC ${rules.ac}: ${s.hits} of ${s.attacks} hit, ${s.crits} crits. Damage rolls: ${s.rolled} of ${s.needed}`);
  if (s.rolled) {
    console.log(`  ${volley.unit === 'zombie' ? 'BLUDGEONING' : 'PIERCING'} ${s.piercing}   NECROTIC ${s.necrotic}   TOTAL ${s.total}`);
    if (s.ignored) console.log(`  (${s.ignored} surplus damage rolls ignored)`);
  }
}

let lastRoll = 0; // time of the newest roll not yet reported
function take(messages) {
  for (const m of messages.sort((a, b) => a.dateTime - b.dateTime)) {
    // The page can announce one roll twice, with different message ids but the same rollId.
    const id = m.data?.rollId ?? m.id;
    if (thrown && !thrown.dice && m.data?.action === 'custom' && !seen.has(id)) {
      const roll = m.data.rolls[0], set = roll.diceNotation.set;
      if (set.length === 1 && set[0].dieType === thrown.die && roll.result.values.length === thrown.n) {
        seen.add(id);
        thrown.dice = roll.result.values;
        continue;
      }
    }
    const unit = unitOf(m.data?.action);
    if (!unit || Number(m.dateTime) < started || seen.has(id)) continue;
    seen.add(id);
    for (const r of m.data.rolls) {
      const roll = { type: r.rollType, total: r.result.total, constant: r.result.constant, kind: r.rollKind, dice: r.result.values, unit };
      if (roll.type !== 'to hit' && roll.type !== 'damage') continue;
      if ((roll.type === 'to hit' && volley.damage.length) || unit !== volley.unit) console.log(`\n--- new volley${unit === volley.unit ? '' : ` (${unit}s)`} ---`);
      volley = addRoll(volley, roll);
      lastRoll = Date.now();
      if (roll.type === 'to hit') {
        const a = attackResult(roll, Infinity, unitRules(unit).hitBonus);
        console.log(`#${volley.attacks.length} to hit ${a.total}${a.crit ? ' CRIT' : a.nat === 1 ? ' (nat 1)' : ''}${/advantage/.test(roll.kind) ? `   ${roll.kind}: ${roll.dice.join(', ')}` : ''}`);
      } else console.log(`#${volley.damage.length} damage ${unit === 'zombie' ? 'd8' : 'd6'}: ${roll.total - roll.constant}`);
    }
  }
  // Wait for a pause, so a burst of rolls prints one list.
  if (lastRoll && !clicking && Date.now() - lastRoll > 1500) report();
}

// --- Main -------------------------------------------------------------------
let clicking = false;
let tab = await findSheet().catch(e => { console.error(e.message); process.exit(1); });
await tab.evaluate(DRAIN);
console.log(`Watching "${opt.action}": +${rules.hitBonus} to hit, 1d6+${rules.dmgBonus} piercing, ${rules.necrotic} necrotic; and "${opt['slam-action']}": +${ZOMBIE.hitBonus}, 1d8+${ZOMBIE.dmgBonus} bludgeoning. Type ? for commands.`);

let lost = false;
async function poll() {
  try {
    take(await tab.evaluate(DRAIN));
    if (lost) { lost = false; console.log('reconnected'); }
  } catch (e) {
    if (!lost) { lost = true; console.log(`lost the sheet (${e.message}); retrying...`); }
    tab.close();
    await sleep(1000);
    tab = await findSheet().catch(() => tab);
  }
}
let running = true;
const polling = (async () => { while (running) { await poll(); await sleep(250); } })();

async function clickMany(which, n, choice) {
  const count = () => which ? volley.damage.length : volley.attacks.length;
  const before = count(), goal = before + n;
  const waitFor = async target => { for (let i = 0; i < 60 && count() < target; i++) await sleep(250); };
  await tab.send('Page.bringToFront'); // hidden tabs may not finish dice rolls
  const action = ACTION[volley.unit]; // once: a hand roll of the other unit mid-batch mustn't switch buttons
  for (let i = 0; i < n; i++) {
    if (!await tab.evaluate(choice ? clickWith(choice, action) : click(which, action))) throw new Error(`cannot see the "${action}" buttons; open the Actions tab on the sheet (no tabs? zoom the browser out)`);
    if (i === 0) {
      await waitFor(before + 1);
      if (count() === before) throw new Error('pressed the button once but no roll appeared, so stopping');
      const kind = volley.attacks.at(-1)?.kind;
      if (choice && kind !== choice) throw new Error(`asked for ${choice} but the sheet rolled "${kind || 'flat'}", so stopping`);
    }
    await sleep(200);
  }
  await waitFor(goal);
  if (count() < goal) console.log(`  clicked ${n} times, but ${goal - count()} rolls have not shown up`);
}

async function rollMany(which, n, choice) {
  clicking = true;
  try { await clickMany(which, n, choice); } finally { clicking = false; }
  report();
}

const HIT = { hit: undefined, hita: 'advantage', hitd: 'disadvantage' };
const SLAM = { slam: undefined, slama: 'advantage', slamd: 'disadvantage' };

// One attack for each living skeleton that can act. Conditions that give disadvantage roll separately,
// in the same volley; with hita the two cancel, so those roll flat.
async function hitAll(cmd, unit) {
  const army = alive(await loadArmy()).filter(s => s.kind === unit);
  if (!army.length) throw new Error(`no ${unit}s standing`);
  const MODE = unit === 'zombie' ? SLAM : HIT;
  const state = loadConditions(army);
  const g = attackGroups(army.map(s => s.name), state);
  if (!g.flat.length && !g.dis.length) throw new Error(`nobody can attack (${why(g.out, state, c => CONDITIONS[c] === 'grey')})`);
  const disMode = MODE[cmd] === 'advantage' ? undefined : 'disadvantage';
  volley = newVolley(unit);
  console.log(`--- new volley --- ${g.flat.length} attack${g.dis.length ? `, ${g.dis.length} with disadvantage (${why(g.dis, state, c => DISADVANTAGE.includes(c))})` : ''}${g.out.length ? `, ${g.out.length} can't act (${why(g.out, state, c => CONDITIONS[c] === 'grey')})` : ''}`);
  clicking = true;
  try {
    if (g.flat.length) await clickMany(0, g.flat.length, MODE[cmd]);
    if (g.dis.length) await clickMany(0, g.dis.length, disMode);
  } finally { clicking = false; }
  report();
}
// Like "prone 5, blinded 3": each skeleton counted once, by its first condition that matters.
function why(names, state, matters) {
  const n = {};
  for (const name of names) { const c = state.conditions[name].find(matters); n[c] = (n[c] ?? 0) + 1; }
  return Object.entries(n).map(([c, k]) => `${c} ${k}`).join(', ');
}
async function command(line) {
  const [cmd, ...args] = line.trim().split(/\s+/);
  const arg = args[0];
  if (!cmd) return report();
  if (/^\d+$/.test(cmd)) { rules.ac = int(cmd); return report(false); }
  if (cmd === 'ac') { rules.ac = arg ? int(arg) : null; return report(!arg); }
  if (cmd === 'new') { volley = newVolley(volley.unit); return console.log('--- new volley ---'); }
  if (cmd in HIT || cmd in SLAM) {
    const unit = cmd in SLAM ? 'zombie' : 'skeleton', MODE = cmd in SLAM ? SLAM : HIT;
    if (shieldUp) console.log('  Shield is still on; if your new turn has started, type: shield off');
    if (!arg) return hitAll(cmd, unit);
    const n = int(arg);
    if (n < 1) throw new Error(`give a number of attacks, like: ${cmd} 40`);
    volley = newVolley(unit); console.log(`--- new volley${unit === 'zombie' ? ' (zombies)' : ''} ---`);
    return rollMany(0, n, MODE[cmd]);
  }
  if (cmd === 'dmg') {
    if (arg) rules.ac = int(arg);
    if (rules.ac === null) throw new Error('add the lowest number that hits, like: dmg 13');
    if (!volley.attacks.length) throw new Error('roll the attacks first, like: hit 62');
    const s = summarize(volley, unitRules(volley.unit));
    if (s.rolled >= s.needed) return report(false);
    return rollMany(1, s.needed - s.rolled);
  }
  if (cmd === 'save') return rollSave(args);
  if (cmd === 'dc') {
    if (!lastSave) throw new Error('roll a save first, like: save dex 15 A1-A8');
    Object.assign(lastSave, splitSaves(lastSave.rolls, int(arg)));
    return showSave();
  }
  if (Object.hasOwn(AC_SPELLS, cmd)) return acSpell(cmd, arg);
  if (cmd === 'build') return build(args);
  if (cmd === 'hp') return showArmy();
  if (cmd === 'map') return placeOnMap(args);
  if (cmd === 'form') return formUp(args);
  if (cmd === 'move') return move(args);
  if (cmd === 'guard') return guard(args);
  if (cmd === 'hurt' || cmd === 'heal') return changeHp(args, cmd === 'hurt' ? hurt : heal);
  if (cmd === 'undo') return undo();
  if (cmd === 'cond') return cond(args);
  if (cmd === 'harvest') return harvest(args);
  if (cmd === 'cast') return cast(args);
  if (cmd === 'rings') { const army = await loadArmy(); return void await syncRings(army, loadConditions(army), true); }
  if (cmd === 'q') { running = false; await polling; process.exit(0); }
  console.log(HELP);
}

const historyFile = path.join(os.homedir(), '.skel_history');
let history = [];
try { history = JSON.parse(fs.readFileSync(historyFile, 'utf8')); } catch { /* first run */ }

const tty = process.stdin.isTTY && process.stdout.isTTY;
const rl = readline.createInterface({
  input: process.stdin, output: tty ? process.stdout : undefined, terminal: tty,
  prompt: '> ', history, historySize: 200, removeHistoryDuplicates: true,
});
if (tty) {
  // Print above the prompt, so incoming rolls don't garble a half-typed command.
  const log = console.log;
  console.log = (...args) => {
    readline.cursorTo(process.stdout, 0);
    readline.clearLine(process.stdout, 0);
    log(...args);
    rl.prompt(true);
  };
  rl.on('history', h => { try { fs.writeFileSync(historyFile, JSON.stringify(h.filter(c => c.trim() !== 'q'))); } catch { /* history is optional */ } });
  rl.on('SIGINT', () => { process.stdout.write('\n'); process.exit(0); }); // Ctrl-C stops a volley midway
  rl.prompt();
}

let queue = Promise.resolve();
rl.on('line', l => {
  if (tty) rl.prompt();
  queue = queue.then(() => command(l)).catch(e => console.log(`  ${e.message}`));
}).on('close', () => { queue.then(() => command('q')); });
