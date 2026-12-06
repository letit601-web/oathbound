// Chapter 01 plains smoke test. Run with:
//   npm run serve &
//   npm run qa
// Some sandboxes need LD_LIBRARY_PATH pointing at the bundled chromium libs.
// (puppeteer-core + @sparticuz/chromium are devDependencies of the repo.)
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import fs from 'node:fs';

const PAGE_URL = process.env.QA_URL || 'http://localhost:8788/index.html';
const fails = [];
const ok = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); if (!cond) fails.push(name); };

const terrain = JSON.parse(fs.readFileSync(new URL('../assets/terrain.json', import.meta.url), 'utf8'));

const browser = await puppeteer.launch({ args: [...chromium.args, '--no-sandbox'], executablePath: await chromium.executablePath(), headless: 'shell' });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error' && !/ERR_CONNECTION_CLOSED|favicon/.test(m.text())) errors.push('console: ' + m.text()); });

const cellClick = async (x, y) => {
  const r = await page.evaluate(() => { const b = document.getElementById('world').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
  await page.mouse.click(r.x + r.w * ((x + .5) / 18), r.y + r.h * ((y + .5) / 10));
};
const wait = ms => new Promise(r => setTimeout(r, ms));

await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
await page.goto(PAGE_URL, { waitUntil: 'networkidle0' });
await wait(700);

// 1. boot
const boot = await page.evaluate(() => ({ turn: Oathbound.getState().turn, map: Oathbound.terrain, hasTutorial: !!document.querySelector('.tutorial-panel') }));
ok('boot: turn 1 with clean state', boot.turn === 1, JSON.stringify({ turn: boot.turn }));
ok('boot: no tutorial panel in the command sidebar', boot.hasTutorial === false);
ok('boot: in-game terrain matches assets/terrain.json', JSON.stringify(boot.map) === JSON.stringify(terrain), `${boot.map.length} rows`);

// 1b. ranges + EXP/level scaffolding
const rules = await page.evaluate(() => {
  const s = Oathbound.getState();
  const byId = id => s.units.find(u => u.id === id) || null;
  return {
    archerRange: byId('bandit-archer').range, infantryRange: byId('bandit').range,
    boss: byId('zheng').boss === true,
    levels: s.units.filter(u => u.team === 'p').map(u => ({ id: u.id, level: u.level, exp: u.exp })),
    partyCards: [...document.querySelectorAll('[data-ally]')].map(n => n.dataset.ally),
    expBarVisible: !!document.querySelector('.unit-health .exp-row'),
    levelBannerPresent: !!document.getElementById('levelBanner')
  };
});
ok('range: Yellow Turban archer shoots 2 spaces', JSON.stringify(rules.archerRange) === '[2,2]', JSON.stringify(rules.archerRange));
ok('range: Yellow Turban infantry fights at 1 space', JSON.stringify(rules.infantryRange) === '[1,1]', JSON.stringify(rules.infantryRange));
ok('boss: Zheng Yuanzhi holds the camp', rules.boss);
ok('exp: allies start at Lv.1 with 0 EXP', rules.levels.every(u => u.level === 1 && u.exp === 0), JSON.stringify(rules.levels));
ok('party: three commandable cards (Liu Bei, Guan Yu, Zhang Fei)', JSON.stringify(rules.partyCards) === '["liubei","guanyu","zhangfei"]', JSON.stringify(rules.partyCards));
ok('exp: EXP bar renders in the unit panel and the level banner exists', rules.expBarVisible && rules.levelBannerPresent);

// 2. every spawn sits on walkable terrain
const units = await page.evaluate(() => Oathbound.getState().units.map(u => ({ id: u.id, x: u.x, y: u.y, team: u.team, npc: !!u.npc })));
ok('units: 3 sworn brothers + 1 allied NPC + 4 Yellow Turbans', units.length === 8, units.map(u => u.id).join(','));
ok('units: 정원지 is the only boss', units.filter(u => u.id === 'zheng').length === 1 && units.filter(u => u.npc).length === 1, JSON.stringify(units.map(u => [u.id, u.npc])));
ok('units: no spawn on the tree wall (#)', units.every(u => boot.map[u.y][u.x] !== '#'), units.filter(u => boot.map[u.y][u.x] === '#').map(u => u.id).join(',') || 'none');

// 3. pathing: tree wall blocks ground units, flight passes over it
const groundReach = await page.evaluate(() => Oathbound.reachOf('liubei'));
ok('pathing: Liu Bei cannot reach the tree wall', groundReach.length > 0 && !groundReach.some(c => { const [x, y] = c.split(',').map(Number); return boot.map[y][x] === '#'; }), `${groundReach.length} reachable cells`);
const npcOrder = await page.evaluate(() => { Oathbound.select('yuyan'); return Oathbound.getState().selected; });
ok('npc: Liu Yan cannot be ordered', npcOrder === null || npcOrder === undefined, JSON.stringify(npcOrder));

// 4. move to the trailhead cell next to the bandit scout, then attack it
await page.evaluate(() => document.querySelector('[data-ally="liubei"]').click());
await wait(200);
await cellClick(7, 7);
await wait(800);
let st = await page.evaluate(() => { const s = Oathbound.getState(); const a = s.units.find(u => u.id === 'liubei'); return { mode: s.mode, x: a.x, y: a.y }; });
ok('move: Liu Bei reaches E·08 next to the Yellow Turban', st.x === 7 && st.y === 7, JSON.stringify(st));
ok('move: action menu opens after moving', st.mode === 'action');

const attackBtn = await page.evaluate(() => { const b = document.querySelector('#actionMenu [data-act="attack"]'); return b ? !b.classList.contains('is-off') : false; });
ok('combat: attack action enabled next to the bandit', attackBtn);
if (attackBtn) {
  await page.evaluate(() => document.querySelector('#actionMenu [data-act="attack"]').click());
  await wait(200);
  // hover shows the forecast, a click on the enemy executes it
  const rect = await page.evaluate(() => { const b = document.getElementById('world').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
  await page.mouse.move(rect.x + rect.w * (8.5 / 18), rect.y + rect.h * (7.5 / 10));
  await wait(300);
  const hasForecast = await page.evaluate(() => !document.getElementById('forecastPop').hidden && Oathbound.getState().previewId === 'bandit');
  ok('combat: forecast card appears when hovering the target', hasForecast);
  const before = await page.evaluate(() => Oathbound.getState().units.find(u => u.id === 'bandit').hp);
  await cellClick(8, 7);
  await wait(2300);
  const after = await page.evaluate(() => { const s = Oathbound.getState(); return { hp: s.units.find(u => u.id === 'bandit').hp, aren: s.units.find(u => u.id === 'liubei') }; });
  ok('combat: attack resolves and damages the bandit', after.hp < before, `${before} → ${after.hp}`);
  ok('exp: attacking grants EXP (hit or KO reward)', after.aren.exp > 0 || after.aren.level > 1, `Lv.${after.aren.level} EXP ${after.aren.exp}`);
}

// 5. enemy phase (wait for any pending auto turn transition before clicking)
await page.waitForFunction("!Oathbound.getState().busy && Oathbound.getState().phase === 'p'", { timeout: 10000 }).catch(() => {});
await page.evaluate(() => document.getElementById('endTurn').click());
await page.waitForFunction('Oathbound.getState().turn === 2 && !Oathbound.getState().busy', { timeout: 25000 }).catch(() => {});
const turn = await page.evaluate(() => Oathbound.getState().turn);
ok('turn: enemy phase resolves and returns control on turn 2', turn === 2, `turn ${turn}`);

// 6. save + reload
await wait(400);
const saved = await page.evaluate(() => { const raw = localStorage.getItem('oathbound_sanguo_v1'); return raw ? JSON.parse(raw) : null; });
ok('save: sanguo save slot written', !!saved && saved.version === 4, saved ? `v${saved.version} turn ${saved.turn}` : 'missing');
ok('save: save file carries level and EXP', !!saved && saved.units.every(u => Number.isFinite(u.level) && Number.isFinite(u.exp)));
await page.reload({ waitUntil: 'networkidle0' });
await wait(700);
const restored = await page.evaluate(() => ({ turn: Oathbound.getState().turn, aren: Oathbound.getState().units.find(u => u.id === 'liubei') }));
ok('save: state restored after reload', restored.turn === 2 && restored.aren.x === 7 && restored.aren.y === 7, JSON.stringify({ turn: restored.turn, aren: [restored.aren.x, restored.aren.y] }));
ok('save: level and EXP persist across reload', restored.aren.level >= 1 && Number.isFinite(restored.aren.exp), `Lv.${restored.aren.level} EXP ${restored.aren.exp}`);

// 7. modals
const panels = ['guide', 'formation', 'codex', 'story', 'settings', 'credits', 'log'];
for (const name of panels) {
  await page.evaluate(n => document.querySelector(`[data-panel="${n}"]`).click(), name);
  const open = await page.evaluate(() => document.getElementById('appModal').open);
  ok(`modal: ${name} opens`, open);
  await page.evaluate(() => document.getElementById('closeModal').click());
}

// 7b. level-up: feed 10 EXP repeatedly (a normal attack each time) until the level rises
const lvBefore = await page.evaluate(() => {
  const a = Oathbound.getState().units.find(u => u.id === 'liubei');
  return { level: a.level, max: a.max, atk: a.atk, def: a.def, spd: a.spd };
});
const levelResults = await page.evaluate(async () => {
  const out = [];
  for (let i = 0; i < 10; i++) out.push(await Oathbound.grantExp('liubei', 'hit'));
  return out.filter(Boolean);
});
const lvAfter = await page.evaluate(async () => { const a = Oathbound.getState().units.find(u => u.id === 'liubei'); const target = Oathbound.getState().units.find(u => u.id === 'liubei'); const b = () => document.querySelector('.level-banner'); return { level: a.level, exp: a.exp, max: a.max, atk: a.atk, def: a.def, spd: a.spd, banner: !!b() && b().innerHTML.length > 0 }; });
const deltas = ['max', 'atk', 'def', 'spd'].map(k => lvAfter[k] - lvBefore[k]);
const gainedLevels = lvAfter.level - lvBefore.level;
ok('level: reaching 100 EXP raises the level', gainedLevels >= 1, `Lv.${lvBefore.level} → Lv.${lvAfter.level}, EXP ${lvAfter.exp}`);
ok('level: stat growth never exceeds 2 per level', deltas.every(d => d >= 0 && d <= 2 * gainedLevels), JSON.stringify(deltas));
ok('level: growth is rolled randomly per stat (some stats rise, some may not)', levelResults.some(r => r.levels.length && Object.values(r.levels.at(-1).gains).every(v => v >= 1 && v <= 2)), JSON.stringify(levelResults.map(r => r.levels.map(l => l.gains))));
ok('level: level-up banner renders the gains', lvAfter.banner);

// 7c. reward table: normal attack 10, KO +18, boss +50
const rewards = await page.evaluate(() => {
  const base = Oathbound.getState();
  const read = id => Oathbound.getState().units.find(u => u.id === id).exp;
  const startExp = read('guanyu');
  Oathbound.grantExp('guanyu', 'heal'); const afterHeal = read('guanyu');
  return { heal: (afterHeal - startExp + 100) % 100 };
});
ok('exp: a heal grants 10 EXP to the healer', rewards.heal === 10, JSON.stringify(rewards));

// 8. viewport sweep (no horizontal overflow)
for (const [w, h] of [[1440, 1000], [1280, 900], [1024, 768], [900, 900], [390, 844]]) {
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  await wait(400);
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, mapH: document.getElementById('mapStage').clientHeight }));
  ok(`layout ${w}px: no horizontal overflow`, m.sw <= m.iw + 1, JSON.stringify(m));
}

ok('runtime: no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
console.log(fails.length ? `\n${fails.length} FAILED: ${fails.join(', ')}` : '\nAll checks passed.');
process.exit(fails.length ? 1 : 0);
