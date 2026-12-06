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
const boot = await page.evaluate(() => ({ turn: Oathbound.getState().turn, map: Oathbound.terrain, guide: Oathbound.getState().guide }));
ok('boot: turn 1 with clean state', boot.turn === 1 && boot.guide === 0, JSON.stringify({ turn: boot.turn, guide: boot.guide }));
ok('boot: in-game terrain matches assets/terrain.json', JSON.stringify(boot.map) === JSON.stringify(terrain), `${boot.map.length} rows`);

// 2. every spawn sits on walkable terrain
const units = await page.evaluate(() => Oathbound.getState().units.map(u => ({ id: u.id, x: u.x, y: u.y, team: u.team })));
ok('units: 3 allies + 4 bandits deployed', units.length === 7, units.map(u => u.id).join(','));
ok('units: exactly one boss in the camp', units.filter(u => u.id === 'boss').length === 1);
ok('units: no spawn on the tree wall (#)', units.every(u => boot.map[u.y][u.x] !== '#'), units.filter(u => boot.map[u.y][u.x] === '#').map(u => u.id).join(',') || 'none');

// 3. pathing: tree wall blocks ground units, flight passes over it
const groundReach = await page.evaluate(() => Oathbound.reachOf('aren'));
ok('pathing: Aren cannot reach the tree wall', groundReach.length > 0 && !groundReach.some(c => { const [x, y] = c.split(',').map(Number); return boot.map[y][x] === '#'; }), `${groundReach.length} reachable cells`);
const flyReach = await page.evaluate(() => Oathbound.reachOf('fin'));
ok('pathing: flying scout can cross the tree wall', flyReach.some(c => { const [x, y] = c.split(',').map(Number); return boot.map[y][x] === '#'; }), `${flyReach.length} reachable cells`);

// 4. guided move to the marker cell, then attack the bandit scout
await page.evaluate(() => document.querySelector('[data-ally="aren"]').click());
await wait(200);
await cellClick(7, 7);
await wait(800);
let st = await page.evaluate(() => { const s = Oathbound.getState(); const a = s.units.find(u => u.id === 'aren'); return { mode: s.mode, x: a.x, y: a.y, guide: s.guide }; });
ok('move: Aren reaches the marker cell E·08', st.x === 7 && st.y === 7, JSON.stringify(st));
ok('move: action menu opens after moving', st.mode === 'action');
ok('tutorial: advances past step 1 after the guided move', st.guide >= 1);

const attackBtn = await page.evaluate(() => { const b = document.querySelector('#actionMenu [data-act="attack"]'); return b ? !b.classList.contains('is-off') : false; });
ok('combat: attack action enabled next to the bandit', attackBtn);
if (attackBtn) {
  await page.evaluate(() => document.querySelector('#actionMenu [data-act="attack"]').click());
  await wait(200);
  // hover shows the forecast, a click on the enemy executes it
  const rect = await page.evaluate(() => { const b = document.getElementById('world').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
  await page.mouse.move(rect.x + rect.w * (8.5 / 18), rect.y + rect.h * (7.5 / 10));
  await wait(300);
  const hasForecast = await page.evaluate(() => !document.getElementById('forecastPop').hidden && Oathbound.getState().previewId === 'raider');
  ok('combat: forecast card appears when hovering the target', hasForecast);
  const before = await page.evaluate(() => Oathbound.getState().units.find(u => u.id === 'raider').hp);
  await cellClick(8, 7);
  await wait(2300);
  const after = await page.evaluate(() => ({ hp: Oathbound.getState().units.find(u => u.id === 'raider').hp, guide: Oathbound.getState().guide }));
  ok('combat: attack resolves and damages the bandit', after.hp < before, `${before} → ${after.hp}`);
  ok('tutorial: advances to the forecast step', after.guide >= 2);
}

// 5. enemy phase (wait for any pending auto turn transition before clicking)
await page.waitForFunction("!Oathbound.getState().busy && Oathbound.getState().phase === 'p'", { timeout: 10000 }).catch(() => {});
await page.evaluate(() => document.getElementById('endTurn').click());
await page.waitForFunction('Oathbound.getState().turn === 2 && !Oathbound.getState().busy', { timeout: 25000 }).catch(() => {});
const turn = await page.evaluate(() => Oathbound.getState().turn);
ok('turn: enemy phase resolves and returns control on turn 2', turn === 2, `turn ${turn}`);

// 6. save + reload
await wait(400);
const saved = await page.evaluate(() => { const raw = localStorage.getItem('oathbound_plains_v1'); return raw ? JSON.parse(raw) : null; });
ok('save: plains save slot written', !!saved && saved.version === 2, saved ? `turn ${saved.turn}` : 'missing');
await page.reload({ waitUntil: 'networkidle0' });
await wait(700);
const restored = await page.evaluate(() => ({ turn: Oathbound.getState().turn, aren: Oathbound.getState().units.find(u => u.id === 'aren') }));
ok('save: state restored after reload', restored.turn === 2 && restored.aren.x === 7 && restored.aren.y === 7, JSON.stringify({ turn: restored.turn, aren: [restored.aren.x, restored.aren.y] }));

// 7. modals
const panels = ['guide', 'formation', 'codex', 'story', 'settings', 'credits', 'log'];
for (const name of panels) {
  await page.evaluate(n => document.querySelector(`[data-panel="${n}"]`).click(), name);
  const open = await page.evaluate(() => document.getElementById('appModal').open);
  ok(`modal: ${name} opens`, open);
  await page.evaluate(() => document.getElementById('closeModal').click());
}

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
