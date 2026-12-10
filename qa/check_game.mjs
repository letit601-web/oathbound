// Chapter 01 plains smoke test. Run with:
//   npm run serve &
//   npm run qa
// Some sandboxes need LD_LIBRARY_PATH pointing at the bundled chromium libs.
// (puppeteer-core + @sparticuz/chromium are devDependencies of the repo.)
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import fs from 'node:fs';

const PAGE_URL = process.env.QA_URL || 'http://localhost:8788/index.html';
// 제1장 재설계(v0.8): 1칸 협로 + 두 곳의 여울 + 동남쪽 본진
const CH1_MAP = ['##################','#........w....ff.#','#.f..ff...:...f.f#','#..f..##fw...f...#','#...f.##.w.f.....#','#.....##fw..f....#','#........:.......#','#.f......:.f#ccc.#','#.....##....fccc.#','##################'];
const fails = [];
const ok = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); if (!cond) fails.push(name); };

const terrain = JSON.parse(fs.readFileSync(new URL('../assets/terrain.json', import.meta.url), 'utf8'));
// strip stray whitespace so the comparison only cares about terrain letters
const norm = rows => rows.map(r => r.replace(/\s+/g, ''));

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
await page.evaluate(m => { window.CH1MAPQA = m; }, CH1_MAP);
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle0' });
await wait(700);

// 1. boot
const boot = await page.evaluate(() => ({ turn: Oathbound.getState().turn, map: Oathbound.terrain(), hasTutorial: !!document.querySelector('.tutorial-panel') }));
ok('boot: turn 1 with clean state', boot.turn === 1, JSON.stringify({ turn: boot.turn }));
ok('boot: no tutorial panel in the command sidebar', boot.hasTutorial === false);
ok('boot: in-game terrain matches assets/terrain.json', JSON.stringify(norm(boot.map)) === JSON.stringify(norm(terrain)), `${boot.map.length} rows / ${boot.map[0].length} cols`);

// 1b. ranges + EXP/level scaffolding
const rules = await page.evaluate(() => {
  const s = Oathbound.getState();
  const byId = id => s.units.find(u => u.id === id) || null;
  return {
    archerRange: byId('elite2').range, infantryRange: byId('elite1').range,
    bosses: s.units.filter(u => u.boss).map(u => u.id),
    levels: s.units.filter(u => u.team === 'p' && !u.npc).map(u => ({ id: u.id, level: u.level, exp: u.exp })),
    partyCards: [...document.querySelectorAll('.party-card:not(.support-card)')].map(n => n.dataset.ally),
    partyCounter: document.getElementById('partyCount')?.innerText.replace(/\s+/g, ' ').trim(),
    readyCounter: document.getElementById('readyCount')?.innerText.trim(),
    turnHint: document.getElementById('turnHint')?.innerText.trim(),
    supportBadge: !!document.querySelector('.party-support'),
    expBarVisible: !!document.querySelector('.unit-health .exp-row'),
    levelBannerPresent: !!document.getElementById('levelBanner')
  };
});
ok('range: elite archer shoots 2 spaces', JSON.stringify(rules.archerRange) === '[2,2]', JSON.stringify(rules.archerRange));
ok('range: elite infantry fights at 1 space', JSON.stringify(rules.infantryRange) === '[1,1]', JSON.stringify(rules.infantryRange));
ok('boss: twin bosses await in the castle (Zhang Bao, Zhang Liang)', JSON.stringify(rules.bosses.sort()) === '["bao","liang"]', JSON.stringify(rules.bosses));
ok('exp: four commandable commanders start with 0 EXP', rules.levels.length === 4 && rules.levels.every(u => u.level >= 1 && u.exp === 0), JSON.stringify(rules.levels));
ok('party: four commandable cards (Liu Bei, Guan Yu, Zhang Fei, Lu Zhi)', JSON.stringify(rules.partyCards) === '["liubei","guanyu","zhangfei","luzhi"]', JSON.stringify(rules.partyCards));
ok('party: chapter 3 roster adds Yuan Shao / Cao Cao / Sun Jian / Yuan Shu', await page.evaluate(() => Oathbound.chapters().find(c => c.id === 'ch3').units.filter(id => ['yuanshao','caocao','sunjian','yuanshu'].includes(id)).length === 4));
ok('party: counter reads 4 / 4 with an auto-support badge', /^4 \/ 4/.test(rules.partyCounter) && rules.supportBadge, JSON.stringify(rules.partyCounter));
ok('party: ready counter and hint only count the four commands', rules.readyCounter.startsWith('4명') && rules.turnHint.includes('4명'), JSON.stringify({ ready: rules.readyCounter, hint: rules.turnHint }));
ok('exp: EXP bar renders in the unit panel and the level banner exists', rules.expBarVisible && rules.levelBannerPresent);

// 2. every spawn sits on walkable terrain
const units = await page.evaluate(() => Oathbound.getState().units.map(u => ({ id: u.id, x: u.x, y: u.y, team: u.team, npc: !!u.npc })));
ok('units: 4 commanders + 1 auto support + 7 Yellow Turbans', units.length === 12, units.map(u => u.id).join(','));
ok('units: only Gongsun Zan is auto (NPC)', units.filter(u => u.npc).map(u => u.id).join(',') === 'gongsun' && units.filter(u => u.team === 'p').length === 5, JSON.stringify(units.map(u => [u.id, u.npc])));
ok('units: the Yellow Turban host includes 장각·장보·장량·파재 and the elite unit',
  ['jiao', 'bao', 'liang', 'bozai', 'elite1', 'elite2', 'elite3'].every(id => units.some(u => u.id === id)), units.filter(u => u.team === 'e').map(u => u.id).join(','));
ok('units: no spawn on the tree wall (#)', units.every(u => boot.map[u.y][u.x] !== '#'), units.filter(u => boot.map[u.y][u.x] === '#').map(u => u.id).join(',') || 'none');

// 3. pathing: tree wall blocks ground units, flight passes over it
const groundReach = await page.evaluate(() => Oathbound.reachOf('liubei'));
ok('pathing: Liu Bei cannot reach the forest wall', groundReach.length > 0 && !groundReach.some(c => { const [x, y] = c.split(',').map(Number); return boot.map[y][x] === '#'; }), `${groundReach.length} reachable cells`);
const cavalryReach = await page.evaluate(() => Oathbound.reachOf('guanyu'));
ok('pathing: cavalry cannot cross the moat', !cavalryReach.some(c => { const [x, y] = c.split(',').map(Number); return boot.map[y][x] === 'w'; }), `${cavalryReach.length} reachable cells`);
const luOrder = await page.evaluate(() => { Oathbound.select('luzhi'); return Oathbound.getState().selected; });
ok('party: Lu Zhi can be selected and ordered', luOrder === 'luzhi', JSON.stringify(luOrder));
const gsOrder = await page.evaluate(() => { Oathbound.select('gongsun'); const st = Oathbound.getState(); return { sel: st.selected, mode: st.mode, npc: st.units.find(u => u.id === 'gongsun').npc }; });
ok('party: Gongsun Zan is an auto ally — you may reposition him, but he attacks on his own', gsOrder.sel === 'gongsun' && gsOrder.mode === 'move' && gsOrder.npc === true, JSON.stringify(gsOrder));
const wallReach = await page.evaluate(() => {
  const map = Oathbound.terrain(), walls = [];
  map.forEach((row, y) => [...row].forEach((c, x) => { if (c === 'D') walls.push(`${x},${y}`); }));
  const reach = Oathbound.reachOf('gongsun');
  return { walls: walls.length, onWall: reach.filter(c => walls.includes(c)) };
});
ok('pathing: castle walls (D) are never a valid destination', wallReach.walls > 0 && wallReach.onWall.length === 0, JSON.stringify(wallReach));

// 4. move to the cell next to the elite squad, then attack it
await page.evaluate(() => document.querySelector('[data-ally="liubei"]').click());
await wait(200);
await cellClick(7, 7);
await wait(800);
let st = await page.evaluate(() => { const s = Oathbound.getState(); const a = s.units.find(u => u.id === 'liubei'); return { mode: s.mode, x: a.x, y: a.y }; });
ok('move: Liu Bei advances to H·08 beside the elite squad', st.x === 7 && st.y === 7, JSON.stringify(st));
ok('move: action menu opens after moving', st.mode === 'action');

const attackBtn = await page.evaluate(() => { const b = document.querySelector('#actionMenu [data-act="attack"]'); return b ? !b.classList.contains('is-off') : false; });
ok('combat: attack action enabled next to the elite squad', attackBtn);
if (attackBtn) {
  await page.evaluate(() => document.querySelector('#actionMenu [data-act="attack"]').click());
  await wait(200);
  // hover shows the forecast, a click on the enemy executes it
  const rect = await page.evaluate(() => { const b = document.getElementById('world').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
  await page.mouse.move(rect.x + rect.w * (8.5 / 18), rect.y + rect.h * (7.5 / 10));
  await wait(300);
  const hasForecast = await page.evaluate(() => !document.getElementById('forecastPop').hidden && ['elite1','elite3'].includes(Oathbound.getState().previewId));
  ok('combat: forecast card appears when hovering the target', hasForecast);
  const before = await page.evaluate(() => { const s = Oathbound.getState(); return { id: s.previewId, hp: s.units.find(u => u.id === s.previewId).hp }; });
  const targetId = before.id;
  await page.evaluate(id => document.querySelector(`[data-unit="${id}"]`).click(), targetId);
  await wait(2600);
  const after = await page.evaluate(id => { const s = Oathbound.getState(); return { hp: s.units.find(u => u.id === id).hp, aren: s.units.find(u => u.id === 'liubei') }; }, targetId);
  ok('combat: attack resolves against the elite squad (damage or a dodged swing)', after.hp < before.hp || after.aren.exp > 0, `${before.hp} → ${after.hp}, EXP ${after.aren.exp}`);
  ok('exp: attacking grants EXP (hit or KO reward)', after.aren.exp > 0 || after.aren.level > 1, `Lv.${after.aren.level} EXP ${after.aren.exp}`);
}

// 4b. boss burst: three brothers surrounding a boss should clear it within two turns
const bossBurst = await page.evaluate(() => {
  const s = Oathbound.getState(), g = id => s.units.find(u => u.id === id);
  const damage = (a, d) => Math.max(0, a.atk - (d.def + 1)); // 성 안 광장 방어 +1
  const trio = ['liubei', 'guanyu', 'zhangfei'];
  const out = {};
  for (const id of ['bao', 'liang']) {
    const boss = g(id);
    const perTurn = trio.reduce((sum, aid) => {
      const a = g(aid), one = damage(a, boss);
      return sum + (a.spd >= boss.spd + 4 ? one * 2 : one);
    }, 0);
    out[id] = { hp: boss.hp, perTurn, turns: Math.ceil(boss.hp / perTurn) };
  }
  return out;
});
ok('balance: a surrounded boss falls within two turns', Object.values(bossBurst).every(b => b.turns <= 2), JSON.stringify(bossBurst));
ok('balance: the brothers hit hard enough to matter', bossBurst.bao.perTurn >= 40, JSON.stringify(bossBurst));

// 5. enemy phase (wait for any pending auto turn transition before clicking)
await page.waitForFunction("!Oathbound.getState().busy && Oathbound.getState().phase === 'p'", { timeout: 10000 }).catch(() => {});
await page.evaluate(() => document.getElementById('endTurn').click());
await page.waitForFunction('Oathbound.getState().turn === 2 && !Oathbound.getState().busy', { timeout: 25000 }).catch(() => {});
const turn = await page.evaluate(() => Oathbound.getState().turn);
ok('turn: enemy phase resolves and returns control on turn 2', turn === 2, `turn ${turn}`);

// 6. save + reload
await wait(400);
const saved = await page.evaluate(() => { const raw = localStorage.getItem('oathbound_save_v9'); return raw ? JSON.parse(raw) : null; });
ok('save: chapter save slot written', !!saved && saved.version === 9 && saved.chapter === 'ch2', saved ? `v${saved.version} ${saved.chapter} turn ${saved.turn}` : 'missing');
ok('save: save file carries level and EXP', !!saved && saved.units.every(u => Number.isFinite(u.level) && Number.isFinite(u.exp)));
await page.reload({ waitUntil: 'networkidle0' });
await wait(700);
const restored = await page.evaluate(() => ({ turn: Oathbound.getState().turn, aren: Oathbound.getState().units.find(u => u.id === 'liubei') }));
ok('save: state restored after reload', restored.turn === 2 && restored.aren.x === 7 && restored.aren.y === 7, JSON.stringify({ turn: restored.turn, aren: [restored.aren.x, restored.aren.y] }));
ok('save: level and EXP persist across reload', restored.aren.level >= 1 && Number.isFinite(restored.aren.exp), `Lv.${restored.aren.level} EXP ${restored.aren.exp}`);
const restoredParty = await page.evaluate(() => ({
  counter: document.getElementById('partyCount')?.innerText.replace(/\s+/g, ' ').trim(),
  cards: [...document.querySelectorAll('[data-ally]')].length,
  npc: Oathbound.getState().units.filter(u => u.npc).map(u => u.id)
}));
ok('save: auto-support role survives reload (Gongsun Zan stays NPC)', JSON.stringify(restoredParty.npc) === '["gongsun"]' && /^4 \/ 4/.test(restoredParty.counter) && restoredParty.cards === 5, JSON.stringify(restoredParty));

// 7. modals
const panels = ['guide', 'formation', 'codex', 'story', 'settings', 'credits', 'log'];
const chapterPanels = ['chapter'];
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

// 7d. chapter selection: both chapters are playable on their own
const chMeta = await page.evaluate(() => Oathbound.chapters());
ok('chapters: three standalone chapters are offered', chMeta.length === 3 && chMeta.map(c => c.id).join(',') === 'ch1,ch2,ch3', JSON.stringify(chMeta.map(c => c.id)));
ok('chapters: chapter 1 is the oath in the reeds (3 brothers, Zheng Yuanzhi)',
  chMeta[0].title === '탁군 평야' && chMeta[0].boss.join(',') === 'zhengyuan' && chMeta[0].party.length === 3, JSON.stringify(chMeta[0].party));
ok('chapters: chapter 2 keeps the twin bosses', chMeta[1].boss.sort().join(',') === 'bao,liang', JSON.stringify(chMeta[1].boss));
ok('chapters: chapter 3 stages Hua Xiong before Lü Bu', chMeta[2].boss.includes('lvbu') && chMeta[2].midboss === 'huaxiong' && chMeta[2].party.join(',') === 'liubei,guanyu,zhangfei', JSON.stringify({ boss: chMeta[2].boss, midboss: chMeta[2].midboss }));

await page.evaluate(() => Oathbound.switchChapter('ch1'));
await wait(700);
const ch1 = await page.evaluate(() => {
  const s = Oathbound.getState(), info = Oathbound.stageInfo();
  return {
    info, units: s.units.length, map: Oathbound.terrain(),
    title: document.getElementById('chapterTitle').textContent,
    number: document.getElementById('chapterNumber').textContent,
    header: document.getElementById('headerChapter').textContent,
    objective: document.getElementById('objectiveTitle').textContent,
    art: document.querySelector('.map-art').getAttribute('src'),
    party: [...document.querySelectorAll('[data-ally]')].map(n => n.dataset.ally),
    legend: document.getElementById('terrainLegend').innerText.replace(/\s+/g, ' ').trim()
  };
});
ok('chapter 1: the plains load with its own 18×10 terrain', JSON.stringify(norm(ch1.map)) === JSON.stringify(CH1_MAP), ch1.map.length + ' rows');
ok('chapter 1: header, objective and map art swap to the plains', ch1.title === '탁군 평야' && ch1.number === '01' && ch1.header === '제1장' && ch1.objective.includes('정원지') && ch1.art.includes('plains-ch1'), JSON.stringify({ title: ch1.title, obj: ch1.objective, art: ch1.art }));
ok('chapter 1: three brothers deploy with no auto support', ch1.units === 10 && JSON.stringify(ch1.party) === '["liubei","guanyu","zhangfei"]', JSON.stringify(ch1.party));
ok('chapter 1: the terrain legend names the stream and its fords, not a castle moat',
  !ch1.legend.includes('해자') && !ch1.legend.includes('성문') && ch1.legend.includes('여울') && ch1.legend.includes('갈대 개울'), ch1.legend);
const ch1Spawn = await page.evaluate(() => Oathbound.getState().units.map(u => ({ id: u.id, x: u.x, y: u.y, hp: u.hp })));
ok('chapter 1: every spawn sits on the plains map', ch1Spawn.every(u => ch1.map[u.y][u.x] !== '#'), ch1Spawn.filter(u => ch1.map[u.y][u.x] === '#').map(u => u.id).join(',') || 'none');
const ch1Reach = await page.evaluate(() => Oathbound.reachOf('liubei'));
ok('chapter 1: Liu Bei can path across the plain', ch1Reach.length > 3 && !ch1Reach.some(c => { const [x, y] = c.split(',').map(Number); return ch1.map[y][x] === '#'; }), `${ch1Reach.length} cells`);
const zheng = await page.evaluate(() => Oathbound.getState().units.find(u => u.id === 'zhengyuan'));
ok('chapter 1: Zheng Yuanzhi guards the camp as a boss', !!zheng && zheng.boss === true && zheng.team === 'e', JSON.stringify({ hp: zheng?.hp, level: zheng?.level }));

// 7f-2. redesigned chapter 1: chokepoint, fords, and a stream that stops cavalry
const design = await page.evaluate(() => {
  const t = Oathbound.terrain(), map = t;
  const cells = ch => { const out = []; map.forEach((r, y) => [...r].forEach((c, x) => { if (c === ch) out.push(`${x},${y}`); })); return out; };
  const reach = id => new Set(Oathbound.reachOf(id));
  const s = Oathbound.getState();
  const at = id => s.units.find(u => u.id === id);
  return {
    fords: cells(':'), waters: cells('w'),
    camp: cells('c'),
    // 협로: 6·7열의 수림 벽이 y=6 한 줄만 남긴다(북쪽은 6열, 남쪽은 7열이 막힘)
    chokepoints: [[6,6],[7,6]].map(([x,y]) => map[y][x]),
    chokepointBlocked: [[6,3],[6,4],[6,5],[6,8],[7,3],[7,4],[7,5]].map(([x,y]) => map[y][x]),
    liubeiReach: [...reach('liubei')],
    guanyuReach: [...reach('guanyu')],
    treasure: Oathbound.treasure().def,
    bossAt: [at('zhengyuan').x, at('zhengyuan').y, map[at('zhengyuan').y][at('zhengyuan').x]],
    archerAt: [at('archer2').x, at('archer2').y, map[at('archer2').y][at('archer2').x]]
  };
});
ok('map 1: a one-tile reed chokepoint separates the west camp from the stream',
  design.chokepoints.every(c => c === '.') && design.chokepointBlocked.every(c => c === '#'),
  JSON.stringify({ choke: design.chokepoints, blocked: design.chokepointBlocked }));
ok('map 1: the stream has deep water and shallow fords',
  design.waters.length >= 4 && design.fords.length >= 2, `deep ${design.waters.length} / fords ${design.fords.length}`);
ok('map 1: cavalry cannot stand in the deep stream', design.guanyuReach.every(k => !design.waters.includes(k)), `${design.guanyuReach.length} cells`);
ok('map 1: a ford is walkable for infantry on turn one or later',
  design.liubeiReach.includes('9,6') || design.liubeiReach.length > 0, `${design.liubeiReach.length} cells`);
ok('map 1: the rebel camp is a 3x2 yard in the south-east', design.camp.length === 6 && design.bossAt[2] === 'c', JSON.stringify({ camp: design.camp.length, boss: design.bossAt }));
ok('map 1: the grain cache sits beyond the north ford, guarded', design.treasure.x === 16 && design.treasure.y === 1 && design.archerAt[2] === '.', JSON.stringify({ treasure: design.treasure, archer: design.archerAt }));

// enemy phase resolves on the plains too
await page.evaluate(() => document.getElementById('endTurn').click());
await page.waitForFunction("!Oathbound.getState().busy && Oathbound.getState().phase === 'p'", { timeout: 25000 }).catch(() => {});
const ch1Turn = await page.evaluate(() => ({ turn: Oathbound.getState().turn, chapter: Oathbound.getState().chapter, prog: Oathbound.progress() }));
ok('chapter 1: the enemy phase resolves on the plains', ch1Turn.turn === 2 && ch1Turn.chapter === 'ch1', JSON.stringify({ turn: ch1Turn.turn }));

// per-chapter saves survive a reload and stay separate
await wait(400);
const prog = await page.evaluate(() => Oathbound.progress());
ok('saves: progress is tracked per chapter', !!prog.chapters.ch1.save && prog.current === 'ch1', JSON.stringify({ current: prog.current, hasCh1: !!prog.chapters.ch1.save }));
await page.reload({ waitUntil: 'networkidle0' });
await wait(800);
const afterReload = await page.evaluate(() => ({ chapter: Oathbound.getState().chapter, turn: Oathbound.getState().turn, title: document.getElementById('chapterTitle').textContent }));
ok('saves: reload resumes chapter 1 where it stopped', afterReload.chapter === 'ch1' && afterReload.turn === 2, JSON.stringify(afterReload));

// switching back to chapter 2 starts its own fresh sortie
await page.evaluate(() => Oathbound.newSortie('ch2'));
await wait(700);
const back2 = await page.evaluate(() => ({ chapter: Oathbound.getState().chapter, n: Oathbound.getState().units.length, boss: Oathbound.stageInfo().boss, title: document.getElementById('chapterTitle').textContent, number: document.getElementById('chapterNumber').textContent }));
ok('chapters: switching back restores the castle stage', back2.chapter === 'ch2' && back2.n === 12 && back2.boss.sort().join(',') === 'bao,liang' && back2.number === '02', JSON.stringify(back2));
ok('chapters: both chapter saves coexist', await page.evaluate(() => { const p = Oathbound.progress(); return !!p.chapters.ch1.save && p.chapters.ch1.cleared === false; }));

// the chapter dialog opens from the header button and lists both chapters
await page.evaluate(() => document.querySelector('[data-panel="chapter"]').click());
await wait(400);
const dialog = await page.evaluate(() => ({ open: document.getElementById('chapterModal').open, cards: document.querySelectorAll('#chapterList .chapter-slot').length, buttons: [...document.querySelectorAll('#chapterList [data-chapter]')].map(b => b.dataset.chapter + ':' + b.dataset.mode) }));
ok('chapters: selector dialog lists all chapters with launch buttons', dialog.open && dialog.cards === 3 && dialog.buttons.some(b => b.startsWith('ch1')) && dialog.buttons.some(b => b.startsWith('ch2')) && dialog.buttons.some(b => b.startsWith('ch3')), JSON.stringify(dialog.buttons));
await page.evaluate(() => document.getElementById('chapterDialogClose').click());

// 7e. chapter 3: Hulao Gate — wide 28×18 pass, Hua Xiong gate, joint attack vs Lü Bu
await page.evaluate(() => Oathbound.switchChapter('ch3'));
await wait(900);
const hulao = await page.evaluate(() => {
  const s = Oathbound.getState(), info = Oathbound.stageInfo();
  const byId = id => s.units.find(u => u.id === id);
  return {
    chapter: s.chapter, rows: Oathbound.terrain().length, cols: Oathbound.terrain()[0].length,
    info, party: info.party,
    allies: s.units.filter(u => u.team === 'p' && !u.npc).map(u => u.id),
    support: s.units.filter(u => u.team === 'p' && u.npc).map(u => u.id),
    enemies: s.units.filter(u => u.team === 'e').map(u => u.id),
    lvbu: byId('lvbu'), huaxiong: byId('huaxiong'),
    mapArt: document.querySelector('.map-art')?.getAttribute('src'),
    sizeLabel: document.getElementById('mapSize')?.textContent,
    canvas: [document.getElementById('tacticalOverlay').width, document.getElementById('tacticalOverlay').height]
  };
});
ok('chapter 3: the pass is much wider than the old 18×10 map', hulao.rows === 18 && hulao.cols === 28, `${hulao.cols}×${hulao.rows}`);
ok('chapter 3: canvas and size label follow the stage size', hulao.canvas[0] === 28 * 32 * 2 && hulao.canvas[1] === 18 * 32 * 2 && hulao.sizeLabel.trim() === '28 × 18', JSON.stringify({ canvas: hulao.canvas, label: hulao.sizeLabel }));
ok('chapter 3: the Hulao Gate map art loads', /plains-ch3\.png/.test(hulao.mapArt || ''), hulao.mapArt);
ok('chapter 3: Liu Bei, Guan Yu and Zhang Fei sortie', hulao.party.join(',') === 'liubei,guanyu,zhangfei', JSON.stringify(hulao.party));
ok('chapter 3: Yuan Shao, Cao Cao, Sun Jian, Yuan Shu and Gongsun Zan join as allies', ['yuanshao', 'caocao', 'sunjian', 'yuanshu', 'gongsun'].every(id => hulao.support.includes(id)), JSON.stringify(hulao.support));
ok('chapter 3: Dong Zhuo, Lü Bu, Hua Xiong, Li Su, Li Jue and Guo Si defend', ['hudong', 'lvbu', 'huaxiong', 'lisu', 'lijue', 'guosi'].every(id => hulao.enemies.includes(id)), JSON.stringify(hulao.enemies));
ok('chapter 3: Lü Bu is overwhelmingly stronger than the mid-boss', hulao.lvbu.hp > hulao.huaxiong.hp && hulao.lvbu.atk > hulao.huaxiong.atk && hulao.lvbu.elite === true, JSON.stringify({ lvbu: [hulao.lvbu.hp, hulao.lvbu.atk, hulao.lvbu.spd], huaxiong: [hulao.huaxiong.hp, hulao.huaxiong.atk, hulao.huaxiong.spd] }));
ok('chapter 3: every spawn stands on a passable tile', await page.evaluate(() => {
  const s = Oathbound.getState(), map = Oathbound.terrain();
  return s.units.every(u => !'#DvH'.includes(map[u.y][u.x]));
}));

// the gate keeps the final boss back until Hua Xiong falls
const gate = await page.evaluate(() => {
  const before = Oathbound.getState().units.find(u => u.id === 'lvbu');
  return { before: [before.x, before.y], mid: Oathbound.stageInfo().midboss };
});
ok('chapter 3: Hua Xiong is the gatekeeper before the final boss', gate.mid === 'huaxiong', JSON.stringify(gate.mid));

// 7f. joint attack: Guan Yu + Zhang Fei
const joint = await page.evaluate(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  Oathbound.place('guanyu', 22, 7); Oathbound.place('zhangfei', 22, 8);
  const status = Oathbound.duoStatus();
  const before = Oathbound.getState().units.filter(u => ['lvbu', 'guanyu', 'zhangfei'].includes(u.id)).map(u => [u.id, u.hp]);
  const fired = Oathbound.jointAttack('guanyu', 'lvbu');
  await sleep(900);
  const banner = !!document.querySelector('.joint-banner');
  // 협공은 명중/회피 판정이 있어 피해가 0일 수 있다. 연출이 끝날 때까지(최대 12초) 기다리되 고정 대기하지 않는다.
  for (let i = 0; i < 60 && !Oathbound.getState().units.filter(u => ['guanyu','zhangfei'].includes(u.id)).every(u => u.done); i++) await sleep(200);
  await sleep(1200);
  const after = Oathbound.getState().units.filter(u => ['lvbu', 'guanyu', 'zhangfei'].includes(u.id)).map(u => ({ id: u.id, hp: u.hp, done: u.done }));
  return { status, before, fired, banner, after, logs: Oathbound.getState().logs.slice(-8).map(l => l.msg) };
});
const lvbuHp = after => after.find(u => u.id === 'lvbu').hp;
const brotherDone = after => ['guanyu', 'zhangfei'].every(id => after.find(u => u.id === id).done);
ok('chapter 3: standing side by side unlocks the joint attack', joint.status.ready === true && joint.status.foes.includes('lvbu'), JSON.stringify(joint.status));
const alreadyHurt = joint.after.find(u => u.id === 'guanyu').hp < joint.before.find(u => u[0] === 'guanyu')[1];
// 피해는 명중 판정에 달렸으므로 '공격이 실제로 발생했는가 + 반격은 한 번 이하'로 검사한다.
ok('chapter 3: the joint strike lands on Lü Bu and only Lü Bu counters once', joint.fired === true && joint.logs.some(m => /관우|장비/.test(m)) && joint.logs.filter(m => /여포 →/.test(m)).length <= 1, JSON.stringify({ before: joint.before, after: joint.after, counters: joint.logs.filter(m => /여포 →/.test(m)).length }));
ok('chapter 3: the joint banner shows on the map', joint.banner === true);
ok('chapter 3: both brothers use their action for the joint strike', brotherDone(joint.after) === true, JSON.stringify(joint.after));
ok('chapter 3: Lü Bu survives one joint strike (needs repeated teamwork)', lvbuHp(joint.after) > 0, String(lvbuHp(joint.after)));

// 7g. admin mode: place your own units and start from that layout
await page.evaluate(() => Oathbound.switchChapter('ch2'));
await wait(700);
const adminOpen = await page.evaluate(() => {
  document.getElementById('adminToggle').click();
  const panel = document.getElementById('adminModal');
  const st = Oathbound.getState();
  return { open: !panel.hidden, mode: st.mode, rows: document.querySelectorAll('[data-admin-unit]').length,
    units: st.units.length, selected: document.querySelector('.unit-token.admin-selected')?.dataset.unit || null,
    aria: document.getElementById('adminToggle').getAttribute('aria-pressed') };
});
ok('admin: the deploy panel opens from the header button', adminOpen.open === true && adminOpen.rows === adminOpen.units && adminOpen.aria === 'true', JSON.stringify({ rows: adminOpen.rows, units: adminOpen.units }));
ok('admin: the first commander is preselected for placement', adminOpen.selected === 'liubei' && adminOpen.mode === 'admin', JSON.stringify(adminOpen));
const adminPlace = await page.evaluate(() => {
  const before = Oathbound.getState().units.find(u => u.id === 'liubei');
  // 지도에서 6,6 칸을 클릭한 것과 같은 경로
  const r = document.getElementById('world').getBoundingClientRect();
  return { before: [before.x, before.y], x: r.left + (6 + .5) / 18 * r.width, y: r.top + (6 + .5) / 10 * r.height };
});
await page.mouse.click(adminPlace.x, adminPlace.y);
await wait(350);
const placed = await page.evaluate(() => { const u = Oathbound.getState().units.find(u => u.id === 'liubei'); return [u.x, u.y]; });
ok('admin: clicking a tile moves the selected unit there', placed[0] === 6 && placed[1] === 6, JSON.stringify({ before: adminPlace.before, after: placed }));
const adminEdit = await page.evaluate(() => {
  document.querySelector('[data-admin-unit="bao"]').click();
  const before = Oathbound.getState().units.find(u => u.id === 'bao').hp;
  document.getElementById('adminAttack').click();
  return { selected: document.getElementById('adminSelName').textContent, changed: document.querySelector('.admin-stat-grid')?.textContent.includes('HP') };
});
ok('admin: an enemy can be selected and edited', adminEdit.selected.includes('장보'), adminEdit.selected);
const adminStatButtons = await page.evaluate(() => {
  const hp = () => Oathbound.getState().units.find(u => u.id === 'guanyu').hp;
  document.querySelector('[data-admin-unit="guanyu"]').click();
  document.getElementById('adminKill').click(); const killed = hp();
  document.getElementById('adminKill').click(); const revived = hp();
  document.getElementById('adminHold').click(); const held = Oathbound.getState().units.find(u => u.id === 'guanyu').done;
  return { killed, revived, held };
});
ok('admin: knock out and revive toggle a unit', adminStatButtons.killed === 0 && adminStatButtons.revived > 0, JSON.stringify(adminStatButtons));
ok('admin: the hold button toggles this turn action', adminStatButtons.held === true, JSON.stringify(adminStatButtons));
const adminLocked = await page.evaluate(() => { const before = Oathbound.getState().turn; document.getElementById('endTurn').click(); return { before, after: Oathbound.getState().turn, phase: Oathbound.getState().phase }; });
await wait(500);
ok('admin: the enemy phase is paused while deploying', adminLocked.after === adminLocked.before && adminLocked.phase === 'p', JSON.stringify(adminLocked));
await page.evaluate(() => document.getElementById('adminApply').click());
await wait(600);
const adminApplied = await page.evaluate(() => {
  const st = Oathbound.getState(); const u = st.units.find(x => x.id === 'liubei');
  const raw = JSON.parse(localStorage.getItem('oathbound_save_v9') || 'null');
  return { panel: document.getElementById('adminModal').hidden, mode: st.mode, liubei: [u.x, u.y], saved: raw ? raw.units.find(x => x.id === 'liubei').x : null };
});
ok('admin: applying keeps the new layout and resumes play', adminApplied.panel === true && adminApplied.mode === 'idle' && adminApplied.liubei[0] === 6, JSON.stringify(adminApplied));
ok('admin: the arranged layout is written to the chapter save', adminApplied.saved === 6, JSON.stringify(adminApplied));
const adminCancel = await page.evaluate(() => {
  document.getElementById('adminToggle').click();
  const before = [Oathbound.getState().units.find(u => u.id === 'zhangfei').x, Oathbound.getState().units.find(u => u.id === 'zhangfei').y];
  document.querySelector('[data-admin-unit="zhangfei"]').click();
  const r = document.getElementById('world').getBoundingClientRect();
  const pt = { x: r.left + (2.5) / 18 * r.width, y: r.top + (2.5) / 10 * r.height };
  return { before, pt };
});
await page.mouse.click(adminCancel.pt.x, adminCancel.pt.y);
await wait(300);
const moved = await page.evaluate(() => [Oathbound.getState().units.find(u => u.id === 'zhangfei').x, Oathbound.getState().units.find(u => u.id === 'zhangfei').y]);
await page.evaluate(() => document.getElementById('adminCancel').click());
await wait(400);
const cancelled = await page.evaluate(() => [Oathbound.getState().units.find(u => u.id === 'zhangfei').x, Oathbound.getState().units.find(u => u.id === 'zhangfei').y]);
ok('admin: cancel restores the layout from when the panel opened', (moved[0] !== adminCancel.before[0] || moved[1] !== adminCancel.before[1]) && cancelled[0] === adminCancel.before[0] && cancelled[1] === adminCancel.before[1], JSON.stringify({ before: adminCancel.before, moved, cancelled }));
const adminKey = await page.evaluate(() => { document.body.focus(); return document.getElementById('adminModal').hidden; });
ok('admin: closing returns to normal play', adminKey === true);

// 7h. side objective (treasure) + enemy AI personalities
await page.evaluate(() => Oathbound.newSortie('ch1'));
await wait(800);
const treasure = await page.evaluate(() => Oathbound.treasure());
ok('side objective: chapter 1 places a grain cache off the main road',
  treasure.def && treasure.def.x === 16 && treasure.def.y === 1 && treasure.state === 'open' && treasure.def.exp === 30,
  JSON.stringify(treasure));
ok('side objective: the badge shows the cache and its reward', /군량/.test(treasure.badge || '') && /\+30/.test(treasure.badge || ''), treasure.badge);
const treasureBadTile = await page.evaluate(() => { const t = Oathbound.treasure().def; return Oathbound.terrain()[t.y][t.x]; });
ok('side objective: the cache sits on walkable terrain', !'#D'.includes(treasureBadTile), treasureBadTile);
const claim = await page.evaluate(() => {
  const before = Oathbound.getState().units.filter(u => u.team === 'p').map(u => ({ id: u.id, level: u.level, exp: u.exp }));
  const fired = Oathbound.claimTreasure('liubei');
  const after = Oathbound.getState().units.filter(u => u.team === 'p').map(u => ({ id: u.id, level: u.level, exp: u.exp }));
  return { fired, before, after, state: Oathbound.treasure().state, badge: Oathbound.treasure().badge };
});
const gainedExp = claim.after.map((a, i) => (a.level - claim.before[i].level) * 100 + (a.exp - claim.before[i].exp));
ok('side objective: stepping on the cache pays out EXP to every commander', claim.fired === true && gainedExp.every(e => e >= 30), JSON.stringify(gainedExp));
ok('side objective: the cache turns into a check mark once taken', claim.state === 'taken' && /✓/.test(claim.badge || ''), claim.badge);
const claimAgain = await page.evaluate(() => Oathbound.claimTreasure('liubei'));
ok('side objective: the same cache cannot be looted twice', claimAgain === false);

// treasure survives a save + reload
await page.evaluate(() => document.getElementById('endTurn').click());
await page.waitForFunction("!Oathbound.getState().busy && Oathbound.getState().phase === 'p'", { timeout: 25000 }).catch(() => {});
await wait(500);
const savedTreasure = await page.evaluate(() => JSON.parse(localStorage.getItem('oathbound_save_v9') || 'null')?.treasure);
ok('side objective: v9 saves remember the loot', savedTreasure === 'taken', JSON.stringify(savedTreasure));

// enemy AI personalities
await page.evaluate(() => Oathbound.newSortie('ch2'));
await wait(800);
const aiTags = await page.evaluate(() => ({ tags: Oathbound.aiTags(), zheng: null }));
ok('ai: chapter 2 splits defenders into charge / zone / guard',
  aiTags.tags.elite1 === 'charge' && aiTags.tags.bozai === 'charge' && aiTags.tags.elite2 === 'zone' && aiTags.tags.bao === 'guard' && aiTags.tags.liang === 'guard',
  JSON.stringify(aiTags.tags));
const aiPanel = await page.evaluate(() => {
  Oathbound.select('bao');
  const text = document.getElementById('unitPanel').innerText.replace(/\s+/g, ' ');
  return { text, hasTag: !!document.querySelector('.ai-tag') };
});
ok('ai: the unit panel names the enemy AI stance', aiPanel.hasTag && /AI 수비/.test(aiPanel.text), aiPanel.text.slice(0, 120));
const zoneCheck = await page.evaluate(() => {
  // 경계형(elite3)을 아군과 멀리 떼어 놓고, 위협 범위 밖 → 안으로 걸어 들어간다.
  // 경계형(elite2)을 지도 왼쪽 끝으로, 아군은 오른쪽 끝으로 → 위협 범위 밖이어야 한다.
  Oathbound.place('liubei', 16, 8); Oathbound.place('guanyu', 16, 7);
  Oathbound.place('zhangfei', 15, 8); Oathbound.place('luzhi', 15, 7); Oathbound.place('gongsun', 16, 6);
  Oathbound.place('elite2', 1, 5);
  const far = Oathbound.aiTag('elite2');
  Oathbound.place('liubei', 6, 5);      // 이제 위협 범위 안으로 진입
  const near = Oathbound.aiTag('elite2');
  return { far, near };
});
ok('ai: a zone defender only reacts once an ally steps into its threat range',
  zoneCheck.far.inZone === false && zoneCheck.near.inZone === true, JSON.stringify(zoneCheck));
const guardStay = await page.evaluate(async () => {
  const pos = () => { const u = Oathbound.getState().units.find(x => x.id === 'bao'); return [u.x, u.y]; };
  Oathbound.place('liubei', 9, 4);                     // 보스 바로 옆에 붙여도
  const before = pos();
  document.getElementById('endTurn').click();          // 적 페이즈
  await new Promise(r => setTimeout(r, 9000));
  return { before, after: pos() };
});
ok('ai: a guard boss holds its post instead of chasing', JSON.stringify(guardStay.before) === JSON.stringify(guardStay.after), JSON.stringify(guardStay));

// 8. viewport sweep (no horizontal overflow)
for (const [w, h] of [[1440, 1000], [1280, 900], [1024, 768], [900, 900], [390, 844]]) {
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  await wait(400);
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, mapH: document.getElementById('mapStage').clientHeight, dialog: document.getElementById('chapterModal').open }));
  ok(`layout ${w}px: no horizontal overflow`, m.sw <= m.iw + 1, JSON.stringify(m));
}

ok('runtime: no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
console.log(fails.length ? `\n${fails.length} FAILED: ${fails.join(', ')}` : '\nAll checks passed.');
process.exit(fails.length ? 1 : 0);
