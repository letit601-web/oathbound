// iPhone 17 portrait/landscape smoke test for Ash Crown.
// Run the static server first: npm run serve
// Then: node qa/mobile_iphone17.mjs
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const url = process.env.QA_URL || 'http://127.0.0.1:8788/index.html';
const fails = [];
const ok = (name, cond, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);
  if (!cond) fails.push(name);
};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox'],
  executablePath: await chromium.executablePath(),
  headless: 'shell'
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', error => errors.push(String(error)));
page.on('console', message => {
  if (message.type() === 'error' && !/favicon/.test(message.text())) errors.push(message.text());
});
page.on('dialog', async dialog => dialog.accept());

await page.setViewport({ width: 402, height: 874, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await page.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1');
await page.goto(url, { waitUntil: 'networkidle0' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle0' });
await wait(700);

const title = await page.evaluate(() => {
  const dialog = document.querySelector('dialog[open]');
  const rect = dialog?.getBoundingClientRect();
  return {
    open: !!dialog,
    fits: !!rect && rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight,
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight
  };
});
ok('title fits iPhone 17 portrait', title.open && title.fits, JSON.stringify(title));
ok('portrait page does not scroll', title.scrollHeight === title.innerHeight, `${title.scrollHeight}/${title.innerHeight}`);

await page.evaluate(() => document.querySelector('[data-ac49="new"]')?.click());
await wait(900);

const battle = await page.evaluate(() => {
  const board = document.getElementById('board').getBoundingClientRect();
  const bottom = document.getElementById('bottom').getBoundingClientRect();
  return {
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight,
    board: [Math.round(board.width), Math.round(board.height)],
    bottomVisible: bottom.bottom <= innerHeight + 1,
    firstControl: document.querySelector('#bottom button')?.textContent.trim(),
    logHidden: document.getElementById('logBox').hidden,
    zoom
  };
});
ok('battle fits one portrait screen', battle.scrollHeight === battle.innerHeight && battle.bottomVisible, JSON.stringify(battle));
ok('battle board uses phone width', battle.board[0] >= 380 && battle.board[1] >= 500, battle.board.join('x'));
ok('battle menu is the first thumb control', battle.firstControl === '전투 메뉴', battle.firstControl);
ok('battle log starts collapsed on mobile', battle.logHidden);
ok('quarter view camera starts zoomed in', battle.zoom > 1.3 && battle.zoom < 1.45, String(battle.zoom));

await page.screenshot({path:'/tmp/convallaria-view.png'});
const mapCheck = await page.evaluate(() => {
  const stones = [0,1,2].map(i => { buildMap(i); return map.flat().filter(c => c.t === 'stone').length; });
  buildMap(0); sortTiles(); render();
  const tile = [...reach.keys()].map(k => k.split(',').map(Number)).find(([x,y]) => !at(x,y));
  const q = pos(tile[0], tile[1]);
  const snapped = hitTile({x:q.x, y:q.y + 8}); const dx=pos(1,0).x-pos(0,0).x; const dy=pos(0,1).y-pos(0,0).y;
  return {stones, transform:getComputedStyle(document.getElementById('map')).transform,
    tile, snapped:snapped && [snapped.x,snapped.y], dx:Math.round(dx), dy:Math.round(dy)};
});
ok('stone obstacles are removed', mapCheck.stones.every(n => n === 0), JSON.stringify(mapCheck));
ok('map uses fixed quarter view', mapCheck.dx>10 && mapCheck.dy>4 && mapCheck.dy<mapCheck.dx && mapCheck.transform==='none', JSON.stringify(mapCheck));
ok('nearby tap snaps to reachable tile', JSON.stringify(mapCheck.tile) === JSON.stringify(mapCheck.snapped), JSON.stringify(mapCheck));

// Tap a reachable empty tile and verify movement plus the command popup.
const moveTarget = await page.evaluate(() => {
  const unit = active();
  const options = [...reach.values()].filter(step => !at(step.x, step.y) && (step.x !== unit.x || step.y !== unit.y));
  const step = options.sort((a, b) => b.cost - a.cost)[0];
  const point = pos(step.x, step.y);
  const rect = document.getElementById('map').getBoundingClientRect();
  return { x: step.x, y: step.y, clientX: rect.left + point.x, clientY: rect.top + point.y * rect.height / document.getElementById('map').height, unitId: unit.id };
});
await page.touchscreen.tap(moveTarget.clientX, moveTarget.clientY);
await wait(1800);
const moved = await page.evaluate(id => {
  const unit = get(id);
  const popup = document.getElementById('commandPopup');
  return {
    x: unit.x,
    y: unit.y,
    phase,
    mode,
    popupVisible: popup && getComputedStyle(popup).display !== 'none',
    popupFits: popup && popup.getBoundingClientRect().left >= 0 && popup.getBoundingClientRect().right <= innerWidth,
    popupHeight: popup ? Math.round(popup.getBoundingClientRect().height) : 0,
    popupBottomGap: popup ? Math.round(document.getElementById('board').getBoundingClientRect().bottom - popup.getBoundingClientRect().bottom) : -1
  };
}, moveTarget.unitId);
ok('tap moves the active unit', moved.x === moveTarget.x && moved.y === moveTarget.y, JSON.stringify({ moveTarget, moved }));
ok('command bar is slim and docked to board bottom', moved.popupVisible && moved.popupFits && moved.popupHeight <= 64 && moved.popupBottomGap <= 10, JSON.stringify(moved));

// Forecast must fit without internal scrolling, with confirm visible immediately.
const targetCards = await page.evaluate(async () => {
  const u = active();
  const enemies = alive().filter(v => v.team === 1);
  enemies.slice(0, 3).forEach((enemy, i) => {
    const spots=[[u.x+2,u.y],[u.x,u.y-2],[u.x-2,u.y]]; enemy.x=spots[i][0]; enemy.y=spots[i][1]; enemy.hp = enemy.maxHp;
  });
  mode = 'attack'; target = null; render();
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const cards = [...document.querySelectorAll('#targetCards button')];
  const markers = document.querySelectorAll('#targetMarkers i').length;
  const labels = cards.map(b => b.textContent.trim());
  if (cards[0]) cards[0].click();
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  return { count: cards.length, markers, labels,
    forecastOpen: document.getElementById('forecastPopup').style.display === 'block' };
});
ok('attack target cards select clustered enemies', targetCards.count >= 1 && targetCards.markers === targetCards.count && targetCards.forecastOpen, JSON.stringify(targetCards));

const forecast = await page.evaluate(() => {
  const unit = active();
  const enemy = alive().find(v => v.team !== unit.team);
  const spots = [[unit.x + 2, unit.y], [unit.x - 2, unit.y], [unit.x, unit.y + 2], [unit.x, unit.y - 2], [unit.x + 1, unit.y], [unit.x - 1, unit.y], [unit.x, unit.y + 1], [unit.x, unit.y - 1]];
  const spot = spots.find(([x, y]) => {
    if (!validCell(x, y) || (at(x, y) && at(x, y) !== enemy)) return false;
    enemy.x = x; enemy.y = y;
    return canAttack(unit, enemy);
  });
  mode = 'attack'; target = enemy.id; render();
  const popup = document.getElementById('forecastPopup');
  const confirm = document.getElementById('confirm');
  const pr = popup.getBoundingClientRect();
  const cr = confirm.getBoundingClientRect();
  return {
    visible: getComputedStyle(popup).display !== 'none',
    height: Math.round(pr.height),
    scrollHeight: popup.scrollHeight,
    clientHeight: popup.clientHeight,
    confirmVisible: cr.top >= pr.top && cr.bottom <= pr.bottom + 1,
    confirmText: confirm.textContent.trim(), unit:[unit.x,unit.y,unit.weapon,unit.range], enemy:[enemy.x,enemy.y], can:canAttack(unit,enemy), mode, target, phase
  };
});
ok('forecast fits without scrolling', forecast.visible && forecast.scrollHeight <= forecast.clientHeight + 1 && forecast.confirmVisible, JSON.stringify(forecast));
await page.evaluate(() => document.getElementById('forecastBack')?.click());
await wait(300);

// Wait and confirm control advances (facing selection was intentionally removed).
await page.evaluate(() => document.getElementById('wait')?.click());
await wait(700);
const advanced = await page.evaluate(id => ({ phase, activeId: active()?.id, previousId: id }), moveTarget.unitId);
ok('wait advances the turn', advanced.activeId !== advanced.previousId || advanced.phase === 'enemy', JSON.stringify(advanced));

// Synthetic touch drag pans without triggering a tile click; pinch changes zoom.
const camera = await page.evaluate(async () => {
  const map = document.getElementById('map');
  const rect = map.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const before = { panX, panY, zoom, phase, activeId: active()?.id };
  const fire = (type, id, x, y) => map.dispatchEvent(new PointerEvent(type, {
    pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true
  }));
  fire('pointerdown', 11, cx, cy);
  fire('pointermove', 11, cx + 45, cy + 25);
  fire('pointerup', 11, cx + 45, cy + 25);
  map.dispatchEvent(new MouseEvent('click', { clientX: cx + 45, clientY: cy + 25, bubbles: true, cancelable: true }));
  const afterPan = { panX, panY, zoom, phase, activeId: active()?.id };

  fire('pointerdown', 21, cx - 35, cy);
  fire('pointerdown', 22, cx + 35, cy);
  fire('pointermove', 21, cx - 70, cy);
  fire('pointermove', 22, cx + 70, cy);
  fire('pointerup', 21, cx - 70, cy);
  fire('pointerup', 22, cx + 70, cy);
  return { before, afterPan, afterPinch: { panX, panY, zoom } };
});
ok('one-finger drag pans the camera', camera.afterPan.panX !== camera.before.panX && camera.afterPan.panY !== camera.before.panY, JSON.stringify(camera));
ok('pinch zooms the camera', camera.afterPinch.zoom > camera.afterPan.zoom, JSON.stringify(camera));

// Landscape should also stay on one screen.
await page.setViewport({ width: 874, height: 402, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await wait(700);
const landscape = await page.evaluate(() => ({
  scrollHeight: document.documentElement.scrollHeight,
  innerHeight,
  boardWidth: Math.round(document.getElementById('board').getBoundingClientRect().width),
  bottomBottom: Math.round(document.getElementById('bottom').getBoundingClientRect().bottom)
}));
ok('battle fits iPhone landscape', landscape.scrollHeight === landscape.innerHeight && landscape.bottomBottom <= landscape.innerHeight + 1, JSON.stringify(landscape));
ok('landscape board remains wide', landscape.boardWidth >= 600, String(landscape.boardWidth));

ok('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();

if (fails.length) {
  console.error(`\n${fails.length} mobile check(s) failed`);
  process.exit(1);
}
console.log('\nAll iPhone 17 mobile checks passed');
