'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const MW = 18, MH = 10, CW = 32, W = MW * CW, H = MH * CW;
  // 제2장 전장: 광종성. 성벽을 두른 황건적 본거지 앞에서 의병이 진을 쳤다.
  // 동쪽 성벽(D) 안쪽은 성 안 광장(c)이고, 해자(w)는 기병이 건널 수 없어 보병이 다리를 건너야 한다.
  const MAP = ['##################','#.........w.DDDDD#','#..f......w.DcccD#','#.....f.f.w.DcccD#','#.f..f....w.DcccD#','#...........DcccD#','#......f....gcccD#','#.f.....f.w.DcccD#','#.....f...w.DDDDD#','##################'];
  const TERRAIN = {
    '.': { name: '평야', icon: 'grass', move: 1, def: 0, evade: 0, desc: '평지. 모든 장수가 이동력 1로 움직입니다.' },
    f: { name: '갈대밭', icon: 'tree', move: 2, def: 0, evade: 15, desc: '이동력 2를 쓰고 회피 +15%를 얻습니다. 갈대에 몸을 숨겨 성벽에 다가가세요.' },
    w: { name: '해자', icon: 'link', move: 3, def: -1, evade: 0, desc: '이동력 3 소모, 방어 -1. 기병은 해자를 건널 수 없습니다.' },
    D: { name: '성벽', icon: 'castle', move: '불가', def: 0, evade: 0, desc: '광종성의 성벽. 성문(g)으로만 성 안에 들어갈 수 있습니다.' },
    g: { name: '성문', icon: 'castle', move: 1, def: 1, evade: 0, desc: '광종성 서쪽 성문. 여기로 성 안에 들어갈 수 있습니다.' },
    c: { name: '성 안 광장', icon: 'flag', move: 1, def: 1, evade: 10, desc: '광종성 안 광장. 방어 +1, 회피 +10%. 사방에 황건의 깃발이 꽂혀 있습니다.' },
    '#': { name: '수림', icon: 'tree', move: '불가', def: 0, evade: 0, desc: '빽빽한 수림은 어떤 장수도 통과할 수 없습니다.' }
  };
  const U = (id, name, en, role, roleIcon, hp, atk, def, spd, mv, range, x, y, extra = {}) => ({ id, name, en, role, roleIcon, hp, max: hp, atk, def, spd, mv, range, x, y, team: 'p', done: false, portrait: id, level: 1, exp: 0, gains: {}, ...extra });
  // 성장률(%) — 파이어 엠블렘처럼 레벨업 때마다 확률 판정으로 능력치가 오릅니다.
  const GROWTHS = {
    liubei: { hp: 65, atk: 45, def: 40, spd: 45 },
    guanyu: { hp: 70, atk: 55, def: 40, spd: 40 },
    zhangfei: { hp: 85, atk: 60, def: 30, spd: 30 },
    luzhi: { hp: 40, atk: 25, def: 35, spd: 30 },
    gongsun: { hp: 65, atk: 50, def: 40, spd: 55 }
  };
  const growthOf = u => GROWTHS[u.id] || { hp: 55, atk: 45, def: 30, spd: 45 };
  const EXP_MAX = 100, LEVEL_MAX = 40, CHAPTER_MAX = 30;
  const STAT_NAME = { hp: 'HP', atk: '공격', def: '방어', spd: '속도' };
  const BASE_EXP = 10;            // 공격·회복 1회당 기본 경험치
  const KO_BONUS = 18;            // 적 처치 추가 경험치
  const BOSS_BONUS = 50;          // 두목 처치 별도 보상
  const BOSS_LEVEL = 7;           // 제2장 쌍두목(장보·장량)의 레벨
  const xpGain = (kind = 'hit') => kind === 'boss' ? BASE_EXP + BOSS_BONUS : kind === 'ko' ? BASE_EXP + KO_BONUS : BASE_EXP;
  const ALL_UNITS = [
    // 아군 (출격 3명)
    U('liubei', '유비', 'LIU BEI', '인의 검병', 'sword', 30, 15, 5, 8, 5, [1, 1], 3, 7, { lord: true, portrait: 'liubei', shortRole: '검병', level: 3, bio: '도원결의의 맏형. 검 한 자루로 형제와 백성의 길을 연다.' }),
    U('guanyu', '관우', 'GUAN YU', '의절의 기병', 'horse', 29, 16, 6, 9, 5, [1, 1], 2, 8, { portrait: 'guanyu', mounted: true, shortRole: '기병', level: 3, bio: '청룡언월도를 든 기병. 긴 수염과 붉은 얼굴로 적진을 가른다.' }),
    U('zhangfei', '장비', 'ZHANG FEI', '맹렬한 창병', 'skill', 36, 18, 4, 5, 4, [1, 1], 4, 8, { portrait: 'zhangfei', shortRole: '창병', level: 3, bio: '장팔사모를 휘두르는 맹장. 성난 고함 한 번에 적의 진형이 무너진다.' }),
    // 아군 지원 (NPC)
    U('luzhi', '노식', 'LU ZHI', '학식의 힐러', 'heart', 22, 6, 4, 6, 4, [1, 1], 2, 6, { portrait: 'luzhi', support: true, heal: 12, healRange: 2, shortRole: '힐러', level: 5, bio: '한실의 대학자이자 노련한 지휘관. 황건적 토벌군의 후방에서 부상병을 돌본다.' }),
    U('gongsun', '공손찬', 'GONGSUN ZAN', '백마의 기병 · 자동', 'horse', 30, 14, 5, 10, 6, [1, 1], 4, 6, { portrait: 'gongsun', npc: true, support: true, mounted: true, shortRole: '기병', level: 5, bio: '백마를 이끄는 유주 최강의 기병. 노식의 휘하로 광종성에 합류했다.' }),
    // 황건적 본대
    U('jiao', '장각', 'ZHANG JIAO', '대현량사 · 황건적 우두머리', 'wand', 40, 11, 5, 7, 4, [1, 2], 15, 4, { team: 'e', portrait: 'jiao', magic: true, level: 8, shortRole: '대현량사' }),
    U('liang', '장량', 'ZHANG LIANG', '인공장군 · 광종성 수비장', 'crown', 46, 12, 4, 5, 0, [1, 2], 14, 6, { team: 'e', portrait: 'liang', boss: true, level: 7, shortRole: '인공장군' }),
    U('bao', '장보', 'ZHANG BAO', '지공장군 · 광종성 수비장', 'crown', 44, 13, 4, 5, 0, [1, 1], 13, 5, { team: 'e', portrait: 'bao', boss: true, level: 7, shortRole: '지공장군' }),
    U('bozai', '파재', 'BO CAI', '황건적 · 무리', 'shield', 26, 10, 4, 4, 3, [1, 1], 13, 3, { team: 'e', portrait: 'elite', level: 5, shortRole: '황건적 무리' }),
    U('elite1', '황건적 정예', 'ELITE', '황건적 · 정예부대', 'sword', 20, 11, 4, 5, 4, [1, 1], 11, 4, { team: 'e', portrait: 'elite', level: 4, shortRole: '정예부대' }),
    U('elite2', '황건적 궁병', 'ARCHER', '황건적 · 활잡이', 'bow', 18, 11, 3, 6, 4, [2, 2], 9, 3, { team: 'e', portrait: 'archer', level: 4, shortRole: '궁병' }),
    U('elite3', '황건적 정예', 'ELITE', '황건적 · 정예부대', 'sword', 20, 11, 4, 5, 4, [1, 1], 8, 7, { team: 'e', portrait: 'elite', level: 4, shortRole: '정예부대' })
  ];
  // 광종성: 유비·관우·장비·노식은 직접 조작하고, 공손찬은 아군 지원 NPC로 매 턴 자동 돌격합니다.
  const RESERVE_IDS = [];
  const INITIAL_UNITS = ALL_UNITS.filter(u => !RESERVE_IDS.includes(u.id));
  // 조작 가능한 4인. 공손찬(npc)은 별도 자동 행동(runNpcPhase)으로 움직입니다.
  const ALLY_IDS = INITIAL_UNITS.filter(u => u.team === 'p' && !u.npc).map(u => u.id);
  const PARTY_IDS = ['liubei', 'guanyu', 'zhangfei', 'luzhi'];   // 조작 가능한 출격 장수 (공손찬은 자동 지원)
  const BOSS_IDS = ['bao', 'liang'];         // 둘 다 격파해야 승리
  const DEFEAT_IDS = ['liubei'];             // 유비 전투불능 시 패배
  const SAVE_KEY = 'oathbound_sanguo_v4', SETTINGS_KEY = 'oathbound_settings_v3';
  const safeRead = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key)); return v === null ? fallback : v; } catch { return fallback; } };
  const safeWrite = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
  let settings = { sound: false, tips: true, motion: true, ...safeRead(SETTINGS_KEY, {}) };
  const freshState = () => ({ units: structuredClone(INITIAL_UNITS), turn: 1, phase: 'p', focused: 'liubei', selected: null, mode: 'idle', origin: null, reach: null, moveThreat: null, previewId: null, target: null, hover: null, path: [], grid: false, threat: false, threatFocus: null, zoom: 1, pan: { x: 0, y: 0 }, busy: false, over: false, logs: [{ turn: 1, msg: '광종성 아래에 당도했습니다. 황건적 본대가 성문을 굳게 닫고 있습니다.' }] });
  let S = freshState();
  const saved = safeRead(SAVE_KEY, null);
  if (saved && saved.version === 7 && Array.isArray(saved.units) && saved.units.length === INITIAL_UNITS.length && saved.units.every(u => Number.isFinite(u.hp) && u.x >= 0 && u.x < MW && u.y >= 0 && u.y < MH && !['#','D'].includes(MAP[u.y][u.x])) && !saved.over) {
    // npc·support 같은 역할 플래그는 정의(INITIAL_UNITS)를 항상 따른다. 세이브는 위치·HP·레벨만 이어받는다.
    S.units = saved.units.map(u => {
      const def = INITIAL_UNITS.find(d => d.id === u.id) || {};
      return { ...u, npc: !!def.npc, support: !!def.support, level: Number.isFinite(u.level) ? u.level : 1, exp: Number.isFinite(u.exp) ? u.exp : 0, gains: u.gains || {} };
    });
    S.turn = saved.turn || 1; S.logs = saved.logs || S.logs;
  }
  const canvas = $('tacticalOverlay'), ctx = canvas.getContext('2d'); ctx.scale(2, 2);
  const unitNodes = new Map(); let toastTimer, hintTimer, audioContext, panDrag = null, suppressClickUntil = 0;
  const alive = () => S.units.filter(u => u.hp > 0);
  const allies = () => alive().filter(u => u.team === 'p');
  const allyFighters = () => allies().filter(u => !u.npc);
  const npcAllies = () => alive().filter(u => u.team === 'p' && u.npc);
  const enemies = () => alive().filter(u => u.team === 'e');
  const getUnit = id => S.units.find(u => u.id === id);
  const selected = () => getUnit(S.selected);
  const focused = () => getUnit(S.focused) || getUnit('aren');
  const at = (x, y) => alive().find(u => u.x === x && u.y === y);
  const inBounds = (x, y) => x >= 0 && x < MW && y >= 0 && y < MH;
  const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const inRange = (u, n) => n >= u.range[0] && n <= u.range[1];
  const keyOf = (x, y) => `${x},${y}`;
  const delay = ms => new Promise(r => setTimeout(r, settings.motion ? ms : Math.min(ms, 30)));
  const fmtRange = u => u.range[0] === u.range[1] ? u.range[0] : `${u.range[0]}–${u.range[1]}`;
  // GitHub Pages 배포판은 PC 전용 외부 카드 폴더에 의존하지 않고 저장소에 포함된 SVG 초상화를 사용합니다.
  // 카드/토큰 아트: Kenney Medieval RTS 유닛 스프라이트에서 뽑은 PNG(upgrade_assets.py 생성)
  const SPRITE_IDS = new Set(INITIAL_UNITS.map(u => u.portrait));
  const portrait = u => SPRITE_IDS.has(u.portrait) ? `assets/units/${u.portrait}.png` : `assets/portraits/${u.portrait}.svg`;
  const tokenArt = u => SPRITE_IDS.has(u.portrait) ? `assets/units/token_${u.portrait}.png` : `assets/portraits/${u.portrait}.svg`;
  const fallbackArt = u => `onerror="this.onerror=null;this.src='assets/portraits/${u.portrait}.svg'"`;
  const labelAt = (x, y) => `${String.fromCharCode(65 + x)} · ${String(y + 1).padStart(2, '0')}`;

  function saveGame() {
    if (S.phase !== 'p' || S.busy) return;
    safeWrite(SAVE_KEY, { version: 7, units: S.units, turn: S.turn, logs: S.logs, over: S.over });
  }
  function notify(message) {
    const t = $('toast'); t.querySelector('span').textContent = message; t.classList.add('visible');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('visible'), 3300);
  }
  function sound(type = 'select') {
    if (!settings.sound) return;
    try {
      audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioContext.createOscillator(), gain = audioContext.createGain();
      oscillator.connect(gain); gain.connect(audioContext.destination); oscillator.type = 'sine';
      const f = type === 'hit' ? 130 : type === 'phase' ? 392 : type === 'heal' ? 659 : type === 'exp' ? 784 : 523;
      oscillator.frequency.setValueAtTime(f, audioContext.currentTime); oscillator.frequency.exponentialRampToValueAtTime(f * (type === 'hit' ? .6 : 1.3), audioContext.currentTime + .13);
      gain.gain.setValueAtTime(.035, audioContext.currentTime); gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + .18);
      oscillator.start(); oscillator.stop(audioContext.currentTime + .2);
    } catch {}
  }
  function log(message) {
    S.logs.push({ turn: S.turn, msg: message }); if (S.logs.length > 70) S.logs.shift();
    $('lastLog').textContent = message;
  }
  // ---- 경험치 · 레벨업 (파이어 엠블렘식) ----
  // 공격/회복 1회마다 기본 경험치, 적 처치 시 추가, 두목 처치 시 별도 보상.
  // 레벨업하면 성장률 확률 판정으로 능력치가 각각 최대 2까지 오릅니다(랜덤).
  function growthRoll(u) {
    const g = growthOf(u), gains = {};
    for (const key of ['hp', 'atk', 'def', 'spd']) {
      const lucky = Math.random() * 100 < g[key] / 2;
      if (Math.random() * 100 < g[key]) gains[key] = lucky ? 2 : 1;
    }
    return gains;
  }
  function levelUp(u, gains) {
    u.level += 1;
    for (const [key, amount] of Object.entries(gains)) {
      if (key === 'hp') { u.max += amount; u.hp += amount; } else u[key] += amount;
    }
    for (const [key, amount] of Object.entries(gains)) u.gains[key] = (u.gains[key] || 0) + amount;
    log(`${u.name} Lv.${u.level} 달성! ${Object.entries(gains).map(([k, v]) => `${STAT_NAME[k]} +${v}`).join(' · ') || '능력치 변동 없음'}`);
  }
  // 경험치 지급 → 100 도달 시 레벨업. 연출용 결과를 돌려줍니다.
  function awardExp(u, kind = 'hit') {
    if (!u || u.team !== 'p' || u.hp <= 0) return null;
    const before = u.level, levels = [];
    u.exp += xpGain(kind);
    while (u.exp >= EXP_MAX && u.level < LEVEL_MAX) {
      u.exp -= EXP_MAX;
      const gains = growthRoll(u);
      levelUp(u, gains);
      levels.push({ level: u.level, gains });
    }
    if (u.level >= LEVEL_MAX) u.exp = Math.min(u.exp, EXP_MAX - 1);
    renderRoster(); renderInspector();
    return { from: before, levels, exp: u.exp, kind };
  }
  async function grantExp(u, kind = 'hit') {
    expPop(u, xpGain(kind)); sound('exp');
    const earned = awardExp(u, kind);
    if (earned?.levels?.length) { await delay(300); showLevelUp(u, earned.levels); await delay(settings.motion ? 1400 : 250); }
    return earned;
  }
  function expPop(u, gained) {
    const el = document.createElement('div'); el.className = 'exp-number'; el.textContent = `EXP +${gained}`;
    el.style.left = `${(u.x + .5) / MW * 100}%`; el.style.top = `${(u.y + .15) / MH * 100}%`;
    $('mapEffects').append(el); setTimeout(() => el.remove(), 1200);
  }
  // 레벨업 배너 — 능력치 상승 내역을 한 줄씩 보여 줍니다.
  let levelBannerTimer;
  function showLevelUp(u, results) {
    const banner = $('levelBanner'), last = results[results.length - 1];
    if (!banner || !last) return;
    const rows = Object.entries(last.gains).map(([k, v]) => `<span>${STAT_NAME[k]} <b>+${v}</b></span>`).join('');
    banner.innerHTML = `<div class="level-banner-top"><span>LEVEL UP</span><em>${u.name}</em><b>Lv.${String(last.level).padStart(2, '0')}</b></div><div class="level-banner-stats">${rows || '<span>능력치 상승 없음</span>'}</div>`;
    banner.classList.remove('visible'); void banner.offsetWidth; banner.classList.add('visible');
    clearTimeout(levelBannerTimer); levelBannerTimer = setTimeout(() => banner.classList.remove('visible'), 2600);
  }
  function terrainAt(x, y) { return TERRAIN[MAP[y]?.[x]] || TERRAIN['.']; }
  // 성벽은 성문으로만 통과할 수 있습니다. 벽 타일('D')은 어떤 방식으로도 넘을 수 없습니다.
  const isWall = (x, y) => MAP[y]?.[x] === 'D';
  const isClosedTile = (x, y) => { const t = MAP[y]?.[x]; return t === 'D' || t === '#'; };
  function moveCost(u, x, y) {
    const t = MAP[y][x];
    if (t === '#' || t === 'D') return Infinity;   // 수림과 성벽은 통과 불가 (성문은 'g')
    if (t === 'w') return u.mounted ? Infinity : 3;   // 해자는 기병이 건널 수 없다
    if (t === 'f') return u.mounted ? 3 : 2;
    return 1;
  }
  function reachable(u) {
    const start = keyOf(u.x, u.y), costs = new Map([[start, 0]]), prev = new Map(), queue = [[u.x, u.y, 0]];
    while (queue.length) {
      queue.sort((a, b) => a[2] - b[2]); const [x, y, spent] = queue.shift();
      if (spent > costs.get(keyOf(x, y))) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy; if (!inBounds(nx, ny)) continue;
        const occupant = at(nx, ny); if (occupant && occupant.team !== u.team) continue;
        const n = spent + moveCost(u, nx, ny), key = keyOf(nx, ny);
        if (n > u.mv || n >= (costs.get(key) ?? Infinity)) continue;
        costs.set(key, n); prev.set(key, keyOf(x, y)); queue.push([nx, ny, n]);
      }
    }
    return { costs, prev };
  }
  function stops(u, reach) { return [...reach.costs.keys()].map(k => k.split(',').map(Number)).filter(([x, y]) => !isClosedTile(x, y) && (!at(x, y) || at(x, y).id === u.id)); }
  function pathTo(reach, x, y) { const path = []; let key = keyOf(x, y); while (key) { path.unshift(key.split(',').map(Number)); key = reach.prev.get(key); } return path; }
  function targets(u) { return enemies().filter(e => inRange(u, dist(u, e))); }
  function healRange(u) { return u.healRange || 1; }
  function healTargets(u) { return allies().filter(a => a.hp < a.max && dist(u, a) <= healRange(u)); }

  function renderUnits() {
    for (const u of S.units) {
      let node = unitNodes.get(u.id);
      if (!node) {
        node = document.createElement('button'); node.type = 'button'; node.dataset.unit = u.id;
        node.innerHTML = `<span class="token-image"><img src="${tokenArt(u)}" ${fallbackArt(u)} alt="" draggable="false"></span><span class="selection-arrow"></span><span class="token-hp"><span></span><i></i></span><span class="token-role">${icon(u.roleIcon)}</span>${u.boss ? `<span class="boss-crown">${icon('crown')}</span>` : ''}`;
        $('units').append(node); unitNodes.set(u.id, node);
      }
      node.className = `unit-token ${u.team === 'e' ? 'enemy' : 'ally'}${S.selected === u.id ? ' selected' : ''}${u.done ? ' acted' : ''}${u.hp <= 0 ? ' dead' : ''}`;
      if (['attack', 'forecast'].includes(S.mode) && u.team === 'e' && selected() && inRange(selected(), dist(selected(), u))) node.classList.add('targetable');
      if (S.mode === 'heal' && u.team === 'p' && selected() && u.hp < u.max && dist(selected(), u) <= healRange(selected())) node.classList.add('healable');
      node.style.left = `${(u.x + .5) / MW * 100}%`; node.style.top = `${(u.y + .5) / MH * 100}%`;
      node.style.zIndex = String(u.y + (S.selected === u.id ? 30 : 1));
      node.querySelector('.token-hp>span').style.width = `${u.hp / u.max * 100}%`;
      node.setAttribute('aria-label', `${u.team === 'e' ? '적' : u.npc ? '아군 NPC' : '아군 장수'} ${u.name}, ${u.role}, HP ${u.hp}/${u.max}${u.done ? ', 행동 완료' : ''}`);
      node.setAttribute('title', `${u.name} · ${u.shortRole} | Lv.${String(u.team === 'e' ? (u.level || 1) : u.level).padStart(2, '0')} | HP ${u.hp}/${u.max}`);
      node.setAttribute('aria-pressed', S.selected === u.id ? 'true' : 'false');
      node.tabIndex = u.hp > 0 ? 0 : -1; node.hidden = u.hp <= 0;
    }
  }
  function renderRoster() {
    $('partyRoster').innerHTML = PARTY_IDS.map((id, index) => {
      const u = getUnit(id);
      return `<button class="party-card${S.focused === id ? ' active' : ''}${u.done ? ' acted' : ''}${u.hp <= 0 ? ' fallen' : ''}" data-ally="${id}" title="${u.name} 선택 (${index + 1})" aria-label="${u.name} 선택, ${u.shortRole}, HP ${u.hp}/${u.max}"><span class="party-card-number">0${index + 1}</span><span class="party-avatar"><img src="${tokenArt(u)}" ${fallbackArt(u)} alt=""></span><span class="party-card-copy"><span class="party-card-name">${u.name}${u.lord ? icon('crown') : ''}<em class="party-card-lv">Lv.${u.level}</em></span><span class="party-card-role">${u.hp <= 0 ? '전투불능' : u.done ? '행동 완료' : u.shortRole}</span><span class="party-mini-hp"><span class="mini-bar"><i style="width:${u.hp / u.max * 100}%"></i></span>${u.hp}<span style="opacity:.45">/${u.max}</span></span></span></button>`;
    }).join('');
    const ready = allyFighters().filter(u => !u.done).length;
    $('partyCount').innerHTML = `${allyFighters().length} <i>/ ${PARTY_IDS.length}</i>${npcAllies().length ? `<em class="party-support">+자동 지원 ${npcAllies().length}</em>` : ''}`;
    $('readyCount').textContent = `${ready}명 행동 가능`;
    $('turnHint').innerHTML = `<span class="ready-dot"></span>${S.phase === 'e' ? '황건적이 움직이고 있습니다. 잠시 기다려 주세요.' : ready ? `아직 행동하지 않은 아군이 ${ready}명 있습니다.` : '모든 장수가 행동을 마쳤습니다.'}`;
  }
  function stat(a, d) {
    const terrain = terrainAt(d.x, d.y), armor = d.def + terrain.def;
    const damage = Math.max(0, a.atk - (a.magic ? Math.floor(armor / 2) : armor));
    let hit = Math.max(40, Math.min(100, 88 + (a.spd - d.spd) * 3 - terrain.evade));
    let crit = Math.max(0, Math.min(30, 4 + (a.spd - d.spd)));
    if (S.turn === 1 && a.id === 'liubei' && d.id === 'bandit') { hit = 100; crit = 0; }
    return { damage, hit, crit };
  }
  function attackPlan(a, d) {
    const list = [[a, d]], n = dist(a, d);
    if (inRange(d, n)) list.push([d, a]);
    if (a.spd >= d.spd + 4) list.push([a, d]);
    else if (d.spd >= a.spd + 4 && inRange(d, n)) list.push([d, a]);
    return list;
  }
  function simulate(a, d) {
    const ap = stat(a, d), dp = stat(d, a);
    let ha = a.hp, hd = d.hp, countA = 0, countD = 0;
    for (const [attacker] of attackPlan(a, d)) {
      if (ha <= 0 || hd <= 0) break;
      if (attacker.id === a.id) { hd = Math.max(0, hd - ap.damage); countA++; } else { ha = Math.max(0, ha - dp.damage); countD++; }
    }
    return { ap, dp, countA, countD, afterA: ha, afterD: hd };
  }
  // 현재 HP는 초록, 예상 손실은 빨간 구간으로 표시하는 게이지(모든 공격이 명중한다고 가정).
  const hpBar = (u, after) => `<div class="pred-bar"><i class="cur" style="width:${after / u.max * 100}%"></i><i class="loss" style="left:${after / u.max * 100}%;width:${(u.hp - after) / u.max * 100}%"></i></div><div class="forecast-hp">HP ${u.hp} → <em class="${after < u.hp ? 'down' : ''}">${after}</em></div>`;
  function forecastHtml(a, d) {
    const { ap, dp, countA, countD, afterA, afterD } = simulate(a, d);
    return `<div class="forecast"><div class="forecast-header">${icon('sword')} 전투 예상<span>전부 명중 시 기준</span></div><div class="forecast-combatants"><div class="forecast-side"><div class="forecast-name">${a.name}</div><div class="forecast-numbers"><b>${ap.damage}</b>${countA > 1 ? '× ' + countA : ''} 피해</div><div class="forecast-details">명중 ${ap.hit}% · 치명 ${ap.crit}%</div>${hpBar(a, afterA)}</div><div class="forecast-center">VS</div><div class="forecast-side defender"><div class="forecast-name">${d.name}</div><div class="forecast-numbers"><b>${countD ? dp.damage : '—'}</b>${countD > 1 ? '× ' + countD : ''} ${countD ? '반격' : '반격 불가'}</div><div class="forecast-details">${countD ? `명중 ${dp.hit}%` : '반격 없음'}</div>${hpBar(d, afterD)}</div></div><div class="forecast-hint">${afterD === 0 ? '명중 시 적을 쓰러뜨릴 수 있습니다.' : countD ? '상대의 반격에 주의하세요.' : '이 거리에서는 상대가 반격하지 못합니다.'}</div></div>`;
  }
  function renderInspector() {
    const panel = $('unitPanel'), u = focused(); if (!u) return;
    const isActing = selected() && selected().id === u.id && S.phase === 'p' && !S.over;
    const action = isActing && S.mode === 'action';
    const forecasting = isActing && S.mode === 'forecast' && getUnit(S.target)?.hp > 0;
    const attackMode = isActing && S.mode === 'attack';
    const healMode = isActing && S.mode === 'heal';
    panel.className = `unit-panel panel${forecasting ? ' has-forecast' : ''}`;
    const place = terrainAt(u.x, u.y);
    panel.innerHTML = `<div class="unit-card-art${u.team === 'e' ? ' enemy' : ''}"><div class="unit-card-copy"><div class="unit-affiliation">${icon(u.team === 'p' ? 'diamond' : 'sword')}${u.team === 'p' ? (u.support ? 'ALLIED SUPPORT' : 'SWORN BROTHERS') : 'YELLOW TURBAN'}</div><div class="unit-card-name"><h3>${u.name}</h3><span>${u.en}</span></div><div class="unit-role">${icon(u.roleIcon)}${u.role}</div><div class="unit-level">Lv.<b>${String(u.team === 'e' ? (u.level || 1) : u.level).padStart(2, '0')}</b></div></div><img src="${portrait(u)}" ${fallbackArt(u)} alt="${u.name}의 카드 일러스트"></div><div class="unit-health"><div class="unit-health-label"><span>${forecasting ? u.name + ' · ' : ''}HP <span style="opacity:.45;margin-left:4px">생명력</span></span><strong>${u.hp} <small>/ ${u.max}</small></strong></div><div class="health-bar"><span style="width:${u.hp / u.max * 100}%"></span></div>${u.team === 'p' ? `<div class="exp-row"><span class="exp-label">EXP</span><span class="exp-bar"><i style="width:${u.exp}%"></i></span><span class="exp-value">${u.exp}</span></div>` : ''}</div><div class="unit-stats"><div class="unit-stat"><span>${icon(u.magic ? 'wand' : 'sword')}${u.magic ? '마력' : '공격'}</span><b>${u.atk}</b></div><div class="unit-stat"><span>${icon('shield')}방어</span><b>${u.def}</b></div><div class="unit-stat"><span>${icon('feather')}속도</span><b>${u.spd}</b></div><div class="unit-stat"><span>${icon('move')}이동</span><b>${u.mv}</b></div></div>${forecasting ? forecastHtml(u, getUnit(S.target)) : ''}${forecasting ? `<div class="unit-actions"><button class="action-button primary" id="confirmAttack">${icon('sword')}공격 실행</button><button class="action-button" id="cancelAction">취소</button></div>` : attackMode || healMode ? `<div class="action-prompt">${healMode ? '회복할 아군을 선택하세요.' : '적에게 커서를 올려 예상 결과를 보고, 클릭해 공격하세요.'}</div><div class="unit-actions"><button class="action-button" id="cancelAction">${icon('undo')}돌아가기</button></div>` : `<div class="unit-state-line"><span>${icon(place.icon)}${place.name} ${place.def ? '· 방어 +' + place.def : ''}</span><span>${u.hp <= 0 ? '전투불능' : u.done ? '행동 완료' : u.team === 'e' ? '적군 · 사거리 ' + fmtRange(u) : '사거리 ' + fmtRange(u) + (u.fly ? ' · 비행' : u.heal ? ` · 치유 ${u.heal} (${healRange(u)}칸)` : '')}</span></div>`}`;
    // 행동 메뉴(공격/스킬/아이템/대기)는 지도 위 캐릭터 옆 창(#actionMenu)에서 처리합니다.
    if ($('cancelAction')) $('cancelAction').onclick = cancelAction;
    if ($('confirmAttack')) $('confirmAttack').onclick = confirmAttack;
  }
  // 이동 후 행동 메뉴: 공격 / 스킬 / 아이템 / 대기. 사거리 안에 적이 없으면 공격·스킬은 회색(비활성) 처리하고, 치유사의 스킬(치유)만 예외로 항상 활성.
  function actionMenuHtml(u) {
    const foes = targets(u).length > 0;
    const cell = (act, name, label, on, cls = '', tip = '') => `<button class="pop-item ${on ? 'is-on' : 'is-off'}${cls}" data-act="${act}" role="menuitem" aria-disabled="${on ? 'false' : 'true'}"${tip ? ` title="${tip}"` : ''}>${icon(name)}<span>${label}</span></button>`;
    const noFoe = '사거리 안에 적이 없습니다';
    return `${cell('attack', 'sword', '공격', foes, foes ? ' primary' : '', foes ? '' : noFoe)}${cell('skill', 'skill', '스킬', !!u.heal || foes, '', u.heal ? '치유 · 아군 회복' : foes ? '' : noFoe)}${cell('item', 'bag', '아이템', true)}${cell('wait', 'check', '대기', true)}<div class="pop-sep"></div><button class="pop-item cancel" data-act="cancel" role="menuitem" title="이동 취소 (우클릭 / Esc)">${icon('undo')}<span>이동 취소</span></button>`;
  }
  function menuAttack() {
    const u = selected(); if (!u || S.busy) return;
    if (!targets(u).length) return notify('사거리 안에 적이 없어 공격할 수 없습니다.');
    enterAttack();
  }
  function menuSkill() {
    const u = selected(); if (!u || S.busy) return;
    if (u.heal) return enterHeal();
    if (!targets(u).length) return notify('사거리 안에 적이 없어 스킬을 사용할 수 없습니다.');
    notify('아직 습득한 스킬이 없습니다.');
  }
  function menuItem() {
    if (S.busy) return;
    notify('소지한 아이템이 없습니다.');
  }
  // 이동이 끝난 유닛 바로 옆에 뜨는 행동 메뉴. 확대/축소와 드래그를 따라가며 크기는 일정하게 유지됩니다.
  function renderActionMenu() {
    const menu = $('actionMenu'), u = selected();
    const show = !!u && S.mode === 'action' && !S.busy && S.phase === 'p' && !S.over;
    if (!show) { menu.hidden = true; return; }
    menu.innerHTML = actionMenuHtml(u); menu.hidden = false; placeActionMenu();
  }
  function placeActionMenu() {
    const menu = $('actionMenu'), u = selected(); if (menu.hidden || !u) return;
    const token = unitNodes.get(u.id), off = Math.round((token ? token.offsetWidth : 42) * S.zoom / 2 + 8);
    const right = u.x < MW - 5, vertical = u.y <= 2 ? 'top' : u.y >= MH - 3 ? 'bottom' : 'mid';
    const tx = right ? `${off}px` : `calc(-100% - ${off}px)`, ty = vertical === 'top' ? '-18px' : vertical === 'bottom' ? 'calc(-100% + 18px)' : '-50%';
    menu.style.left = `${(u.x + .5) / MW * 100}%`; menu.style.top = `${(u.y + .5) / MH * 100}%`;
    menu.style.transform = `scale(${1 / S.zoom}) translate(${tx}, ${ty})`;
  }
  // 공격 모드에서 사거리 안의 적에게 커서를 올리면: 전투 예상표 + 지도 위 HP 게이지에 예상 손실(빨간색) 표시.
  function updatePreview(x, y) {
    const a = selected(); let id = null;
    if (a && S.mode === 'attack' && !S.busy) { const t = at(x, y); if (t && t.team === 'e' && inRange(a, dist(a, t))) id = t.id; }
    if (id !== S.previewId) { S.previewId = id; renderPreview(); drawOverlay(); }
  }
  function renderPreview() {
    const card = $('forecastPop'), a = selected(), d = S.previewId ? getUnit(S.previewId) : null;
    for (const node of unitNodes.values()) { const loss = node.querySelector('.token-hp>i'); if (loss) loss.style.width = '0'; }
    if (!a || !d || d.hp <= 0 || S.mode !== 'attack' || !inRange(a, dist(a, d))) { S.previewId = null; card.hidden = true; return; }
    const sim = simulate(a, d);
    for (const [u, after] of [[d, sim.afterD], [a, sim.afterA]]) {
      const loss = unitNodes.get(u.id)?.querySelector('.token-hp>i'); if (!loss) continue;
      loss.style.left = `${after / u.max * 100}%`; loss.style.width = `${(u.hp - after) / u.max * 100}%`;
    }
    card.innerHTML = forecastHtml(a, d); card.hidden = false; placeForecast();
  }
  function placeForecast() {
    const card = $('forecastPop'), a = selected(), d = S.previewId ? getUnit(S.previewId) : null; if (card.hidden || !a || !d) return;
    const token = unitNodes.get(d.id), off = Math.round((token ? token.offsetWidth : 42) * S.zoom / 2 + 8);
    let right = a.x <= d.x; if (right && d.x >= MW - 6) right = false; else if (!right && d.x < 5) right = true;
    const vertical = d.y <= 2 ? 'top' : d.y >= MH - 3 ? 'bottom' : 'mid';
    const tx = right ? `${off}px` : `calc(-100% - ${off}px)`, ty = vertical === 'top' ? '-18px' : vertical === 'bottom' ? 'calc(-100% + 18px)' : '-50%';
    card.style.left = `${(d.x + .5) / MW * 100}%`; card.style.top = `${(d.y + .5) / MH * 100}%`;
    card.style.transform = `scale(${1 / S.zoom}) translate(${tx}, ${ty})`;
  }
  function renderTurn() {
    $('turnNumber').textContent = String(S.turn).padStart(2, '0');
    $('phaseEnglish').textContent = S.phase === 'p' ? 'PLAYER PHASE' : 'ENEMY PHASE';
    $('phaseKorean').innerHTML = `<i style="${S.phase === 'e' ? 'background:#cc9677' : ''}"></i>${S.phase === 'p' ? '아군 페이즈' : '황건적 페이즈'}`;
    $('endTurn').disabled = S.phase === 'e' || S.busy || S.over;
  }
  function renderAll() { renderUnits(); renderRoster(); renderInspector(); renderTurn(); drawOverlay(); renderActionMenu(); renderPreview(); }
  function drawCell(x, y, fill, stroke = null, inset = 1.5) {
    const px = x * CW + inset, py = y * CW + inset, size = CW - inset * 2;
    ctx.beginPath(); ctx.roundRect(px, py, size, size, 1.8); ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.lineWidth = .65; ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function threatCells(e) {
    const cells = new Set(), r = reachable(e);
    for (const [x, y] of stops(e, r)) {
      for (let dy = -e.range[1]; dy <= e.range[1]; dy++) for (let dx = -e.range[1]; dx <= e.range[1]; dx++) {
        if (!inRange(e, Math.abs(dx) + Math.abs(dy)) || !inBounds(x + dx, y + dy)) continue;
        if (!isClosedTile(x + dx, y + dy) && !isClosedTile(x, y)) cells.add(keyOf(x + dx, y + dy));
      }
    }
    return cells;
  }
  function drawOverlay() {
    ctx.clearRect(0, 0, W, H);
    if (S.grid) {
      ctx.strokeStyle = '#e5e3bb28'; ctx.lineWidth = .4;
      for (let x = 0; x <= MW; x++) { ctx.beginPath(); ctx.moveTo(x * CW, 0); ctx.lineTo(x * CW, H); ctx.stroke(); }
      for (let y = 0; y <= MH; y++) { ctx.beginPath(); ctx.moveTo(0, y * CW); ctx.lineTo(W, y * CW); ctx.stroke(); }
    }
    if (S.threat || S.threatFocus) {
      const cells = new Set();
      for (const e of enemies().filter(e => S.threat || e.id === S.threatFocus)) for (const key of threatCells(e)) cells.add(key);
      for (const key of cells) { const [x, y] = key.split(',').map(Number); drawCell(x, y, '#ba563034', '#ffc1a044'); }
    }
    const u = selected();
    if (u && S.mode === 'move' && S.reach) {
      const danger = S.moveThreat || new Set();
      for (const [x, y] of stops(u, S.reach)) {
        if (x === u.x && y === u.y) continue;
        if (isWall(x, y)) continue;                       // 성벽 위는 이동 칸으로 보여주지 않는다
        if (danger.has(keyOf(x, y))) drawCell(x, y, '#f0892a5c', '#ffbe7ae0');
        else drawCell(x, y, '#3f8fe058', '#a9d2ffb8');
      }
      drawCell(u.x, u.y, '#ecd28e24', '#f7e1a9b0');
    }
    if (u && ['attack', 'forecast', 'heal'].includes(S.mode)) {
      for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
        const n = Math.abs(x - u.x) + Math.abs(y - u.y);
        if ((S.mode === 'heal' ? n <= healRange(u) : inRange(u, n)) && !isClosedTile(x, y) && MAP[y][x] !== 'f') drawCell(x, y, S.mode === 'heal' ? '#96c88d30' : '#b5553635', S.mode === 'heal' ? '#d1e3b966' : '#ffd4a86b');
      }
    }
    if (S.path.length > 1 && S.mode === 'move') {
      ctx.beginPath(); S.path.forEach(([x, y], i) => i ? ctx.lineTo((x + .5) * CW, (y + .5) * CW) : ctx.moveTo((x + .5) * CW, (y + .5) * CW));
      ctx.setLineDash([3, 3]); ctx.lineWidth = 1.2; ctx.strokeStyle = '#f6e4a8d9'; ctx.lineCap = 'round'; ctx.stroke(); ctx.setLineDash([]);
      const [x, y] = S.path[S.path.length - 1]; ctx.beginPath(); ctx.arc((x + .5) * CW, (y + .5) * CW, 3, 0, Math.PI * 2); ctx.fillStyle = '#ead29b'; ctx.fill();
    }
    const focusT = S.mode === 'forecast' ? getUnit(S.target) : S.mode === 'attack' ? getUnit(S.previewId) : null;
    if (focusT && focusT.hp > 0) drawCell(focusT.x, focusT.y, '#e2504024', '#ffb08ae6', 1);
    if (S.hover && !S.busy) { const [x, y] = S.hover; drawCell(x, y, '#fff7cd06', '#fff2c999', .6); }
  }
  function inspectTerrain(x, y) {
    const t = terrainAt(x, y);
    $('terrainDetail').innerHTML = `<span class="terrain-icon">${icon(t.icon)}</span><strong>${t.name}</strong><span class="terrain-stat">이동 ${t.move} <i>·</i> 방어 +${t.def} <i>·</i> 회피 +${t.evade}%</span>`;
    $('tileCoordinate').textContent = labelAt(x, y);
  }
  function undoMovement() {
    if (S.origin && selected()) { selected().x = S.origin.x; selected().y = S.origin.y; }
    S.origin = null;
  }
  function selectUnit(id, announce = false) {
    const u = getUnit(id); if (!u || S.busy) return;
    if (u.npc) { S.focused = id; notify(`${u.name}은(는) 자동 지원 부대로, 매 턴 스스로 돌격합니다.`); renderInspector(); return; }
    if (S.phase !== 'p') { notify('적군 페이즈가 끝날 때까지 기다려 주세요.'); return; }
    if (S.origin && S.selected !== id) undoMovement();
    S.focused = id; S.target = null; S.path = []; S.threatFocus = null;
    if (u.hp <= 0 || u.done || S.over || u.team === 'e') {
      S.selected = null; S.mode = 'idle'; renderAll();
      if (u.done && announce) notify(`${u.name}은(는) 이번 턴의 행동을 마쳤습니다.`);
      return;
    }
    if (S.origin) undoMovement();
    S.selected = id; S.mode = 'move'; S.reach = reachable(u); S.hover = [u.x, u.y];
    S.moveThreat = new Set(); for (const e of enemies()) for (const key of threatCells(e)) S.moveThreat.add(key);
    renderAll(); inspectTerrain(u.x, u.y); sound();
    if (announce && settings.tips) notify(`${u.name} 선택 · 파란 칸을 클릭해 이동하세요. 주황 칸은 적의 공격 범위입니다.`);
  }
  function focusEnemy(id) {
    const enemy = getUnit(id); if (!enemy || enemy.hp <= 0) return;
    S.focused = id; S.threatFocus = S.threatFocus === id ? null : id;
    renderInspector(); drawOverlay();
  }
  function cellFromEvent(event) {
    const r = $('world').getBoundingClientRect();
    return [Math.floor((event.clientX - r.left) / r.width * MW), Math.floor((event.clientY - r.top) / r.height * MH)];
  }
  async function walk(u, path) {
    for (const [x, y] of path.slice(1)) {
      if (isClosedTile(x, y)) break;   // 성벽·수림 타일은 절대 밟지 않는다
      u.x = x; u.y = y; renderUnits(); await delay(130);
    }
  }
  async function moveTo(x, y) {
    const u = selected(); if (!u || !S.reach || !S.reach.costs.has(keyOf(x, y))) return;
    if (isClosedTile(x, y)) { notify('성벽과 수림은 지나갈 수 없습니다. 성문으로만 성 안에 들어갈 수 있습니다.'); return; }
    if (at(x, y) && at(x, y).id !== u.id) { notify('다른 유닛이 있는 칸에는 멈출 수 없습니다.'); return; }
    S.origin = { x: u.x, y: u.y }; S.busy = true;
    const path = pathTo(S.reach, x, y); S.path = []; S.hover = null; renderTurn(); drawOverlay();
    await walk(u, path); S.busy = false; S.mode = 'action';
    log(`${u.name}, ${labelAt(x, y)}(으)로 이동.`); renderAll(); inspectTerrain(x, y); sound();
    if (!targets(u).length && !u.heal && settings.tips) notify('공격할 적이 없습니다. 대기하거나 이동을 취소하세요.');
  }
  function enterAttack() {
    const u = selected(); if (!u || S.busy) return;
    const foes = targets(u); if (!foes.length) { notify('사거리 안에 공격할 적이 없습니다.'); return; }
    S.mode = 'attack'; S.target = null; S.previewId = null; S.focused = u.id; S.threatFocus = null;
    if (settings.tips) notify('적에게 커서를 올리면 전투 예상이 표시됩니다. 클릭하면 공격합니다.');
    renderAll(); sound();
  }
  function enterHeal() {
    const u = selected(); if (!u || !u.heal || S.busy) return;
    if (!healTargets(u).length) return notify('가까운 아군이 모두 건강합니다.');
    S.mode = 'heal'; S.target = null; renderAll(); notify('초록색 범위 안에서 회복할 아군을 선택하세요.');
    if (window.innerWidth <= 760) $('mapStage').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function cancelAction() {
    if (S.busy || S.phase !== 'p' || S.over) return;
    if (['forecast', 'attack', 'heal'].includes(S.mode)) { S.mode = 'action'; S.target = null; S.focused = S.selected; renderAll(); return; }
    if (S.mode === 'action' && selected()) { const id = S.selected; undoMovement(); S.mode = 'idle'; selectUnit(id); notify('이동을 취소했습니다.'); return; }
    undoMovement(); S.selected = null; S.mode = 'idle'; S.reach = null; S.path = []; S.target = null; S.threatFocus = null; renderAll();
  }
  function finishAction() {
    const u = selected(); if (!u || S.busy) return;
    u.done = true; S.origin = null; S.selected = null; S.mode = 'idle'; S.reach = null; S.path = []; S.target = null;
    log(`${u.name}, 행동을 마쳤습니다.`); renderAll(); saveGame();
    autoEndTurn();
  }
  // 조작 가능한 네 장수가 모두 행동을 마치면 잠시 뒤 자동으로 턴을 종료합니다(수동 턴 종료도 그대로 가능).
  function autoEndTurn() {
    const ready = () => !S.over && S.phase === 'p' && !S.busy && allyFighters().length > 0 && allyFighters().every(a => a.done);
    if (!ready()) return;
    notify('모든 장수가 행동을 마쳤습니다. 공손찬이 돌격한 뒤 턴이 넘어갑니다.');
    setTimeout(() => { if (ready()) endTurn(); }, 900);
  }
  function floatEffect(u, text, type = '') {
    const el = document.createElement('div'); el.className = `damage-number ${type}`; el.textContent = text;
    el.style.left = `${(u.x + .5) / MW * 100}%`; el.style.top = `${(u.y + .1) / MH * 100}%`;
    $('mapEffects').append(el); setTimeout(() => el.remove(), 1000);
  }
  async function hit(a, d) {
    const stats = stat(a, d), node = unitNodes.get(a.id);
    node?.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.7)', scale: '1.07' }, { filter: 'brightness(1)' }], { duration: settings.motion ? 250 : 1 });
    await delay(160);
    if (Math.random() * 100 < stats.hit) {
      const critical = Math.random() * 100 < stats.crit, damage = stats.damage * (critical ? 3 : 1);
      d.hp = Math.max(0, d.hp - damage);
      const dn = unitNodes.get(d.id); dn?.classList.add('hit'); setTimeout(() => dn?.classList.remove('hit'), 380);
      floatEffect(d, critical ? `${damage} !` : String(damage), critical ? 'critical' : '');
      const slash = document.createElement('div'); slash.className = 'hit-flash'; slash.style.left = `${(d.x + .5) / MW * 100}%`; slash.style.top = `${(d.y + .5) / MH * 100}%`; $('mapEffects').append(slash); setTimeout(() => slash.remove(), 350);
      log(`${a.name} → ${d.name}: ${damage} 피해${critical ? ' (치명타)' : ''}.`); sound('hit');
    } else { floatEffect(d, 'MISS', 'miss'); log(`${d.name}, ${a.name}의 공격을 회피.`); }
    const hpbar = unitNodes.get(d.id)?.querySelector('.token-hp>span'); if (hpbar) hpbar.style.width = `${d.hp / d.max * 100}%`;
    renderInspector(); await delay(410);
    if (d.hp <= 0) { unitNodes.get(d.id)?.classList.add('dead'); log(`${d.name} 전투불능.`); await delay(320); }
    renderUnits(); renderRoster();
  }
  async function battle(a, d) {
    for (const [attacker, defender] of attackPlan(a, d)) {
      if (attacker.hp <= 0 || defender.hp <= 0) break;
      await hit(attacker, defender);
    }
  }
  async function confirmAttack() {
    const a = selected(), d = getUnit(S.target);
    if (!a || !d || d.hp <= 0 || S.busy || !inRange(a, dist(a, d))) return;
    S.busy = true; S.mode = 'idle'; S.target = null; S.origin = null; S.hover = null; renderAll();
    await battle(a, d);
    // 공격 1회당 경험치, 적을 쓰러뜨렸다면 처치 보너스(두목은 별도 보상).
    if (a.team === 'p' && a.hp > 0) {
      const kind = d.hp <= 0 ? (d.boss ? 'boss' : 'ko') : 'hit';
      if (d.hp <= 0) log(d.boss ? `${d.name} 처치 · 두목 격파 보상!` : `${d.name} 처치!`);
      await grantExp(a, kind);
    }
    a.done = true; S.selected = null; S.focused = a.id; S.mode = 'idle'; S.busy = false;
    renderAll();
    if (!checkEnd()) { saveGame(); autoEndTurn(); }
  }
  async function healUnit(target) {
    const healer = selected(); if (!healer || !healer.heal || S.busy || target.team !== 'p' || target.hp >= target.max || dist(healer, target) > healRange(healer)) return;
    S.busy = true; const amount = Math.min(healer.heal, target.max - target.hp); target.hp += amount;
    floatEffect(target, `+${amount}`, 'heal'); sound('heal'); log(`${healer.name}, ${target.name}의 HP ${amount} 회복.`); renderUnits();
    await delay(420);
    await grantExp(healer, 'heal');
    S.busy = false; finishAction();
  }
  async function showPhase(enemy = false) {
    const banner = $('phaseBanner'); banner.classList.toggle('enemy', enemy);
    banner.querySelector('span').textContent = enemy ? 'ENEMY PHASE' : 'PLAYER PHASE';
    banner.querySelector('strong').textContent = enemy ? '황건적의 차례' : `아군의 차례 · 턴 ${S.turn}`;
    banner.classList.add('visible'); sound('phase'); await delay(950); banner.classList.remove('visible'); await delay(220);
  }
  // 아군 지원 NPC는 조작할 수 없지만, 아군 페이즈가 시작될 때 스스로 한 번씩 움직입니다.
  async function npcAction(u) {
    if (u.hp <= 0) return;
    // 노식 같은 힐러형 지원은 공격하지 않습니다. 부상자를 회복하고, 없으면 뒤에서 대기합니다.
    if (u.heal) {
      const hurt = healTargets(u).sort((a, b) => (a.hp / a.max) - (b.hp / b.max))[0];
      if (hurt) {
        S.focused = u.id; renderInspector();
        log(`${u.name}, ${hurt.name}에게 치유의 손길을 뻗습니다.`);
        await delay(320);
        const amount = Math.min(u.heal, hurt.max - hurt.hp); hurt.hp += amount;
        floatEffect(hurt, `+${amount}`, 'heal'); sound('heal');
        log(`${u.name}, ${hurt.name}의 HP ${amount} 회복.`);
        renderUnits(); renderRoster(); renderInspector(); await delay(420);
        return;
      }
      const wounded = allies().filter(a => a.hp < a.max).sort((a, b) => dist(u, a) - dist(u, b))[0];
      if (!wounded) return;
      const reach = reachable(u), options = stops(u, reach);
      let target = [u.x, u.y], min = dist(u, wounded);
      for (const [x, y] of options) { const n = Math.abs(x - wounded.x) + Math.abs(y - wounded.y); if (n < min) { min = n; target = [x, y]; } }
      if (target[0] === u.x && target[1] === u.y) return;
      S.focused = u.id; renderInspector(); await walk(u, pathTo(reach, target[0], target[1]));
      return;
    }
    // 공손찬(기병)은 사거리 안의 가장 약한 적을 노려 돌격합니다.
    const reach = reachable(u), options = stops(u, reach); let best = null;
    for (const [x, y] of options) {
      for (const t of enemies()) {
        if (!inRange(u, Math.abs(x - t.x) + Math.abs(y - t.y))) continue;
        const stats = stat(u, t), score = Math.min(stats.damage, t.hp) * stats.hit / 100 + (stats.damage >= t.hp ? 40 : 0) + (t.boss ? 12 : 0) - reach.costs.get(keyOf(x, y)) * .1;
        if (!best || score > best.score) best = { x, y, target: t, score };
      }
    }
    if (best) {
      S.focused = u.id; renderInspector(); await walk(u, pathTo(reach, best.x, best.y)); await delay(180); await battle(u, best.target);
    } else {
      const near = enemies().sort((a, b) => dist(u, a) - dist(u, b))[0];
      if (!near || dist(u, near) > 8) return;
      let target = [u.x, u.y], min = dist(u, near);
      for (const [x, y] of options) { const n = Math.abs(x - near.x) + Math.abs(y - near.y); if (n < min) { min = n; target = [x, y]; } }
      if (target[0] === u.x && target[1] === u.y) return;
      S.focused = u.id; renderInspector(); await walk(u, pathTo(reach, target[0], target[1]));
    }
  }
  async function runNpcPhase() {
    for (const u of npcAllies()) {
      if (S.over) return;
      await npcAction(u);
      renderUnits(); renderRoster(); renderTurn(); drawOverlay(); await delay(150);
    }
  }
  async function enemyAction(e) {
    if (e.hp <= 0 || !allies().length) return;
    const near = allies().sort((a, b) => dist(e, a) - dist(e, b))[0];
    if (e.id === 'guard' && dist(e, near) > 5) return;
    const reach = reachable(e), options = stops(e, reach); let best = null;
    for (const [x, y] of options) {
      for (const t of allies()) {
        if (!inRange(e, Math.abs(x - t.x) + Math.abs(y - t.y))) continue;
        const stats = stat(e, t), score = Math.min(stats.damage, t.hp) * stats.hit / 100 + (stats.damage >= t.hp ? 40 : 0) + (t.lord ? 1 : 0) - reach.costs.get(keyOf(x, y)) * .1;
        if (!best || score > best.score) best = { x, y, target: t, score };
      }
    }
    if (best) {
      S.focused = e.id; renderInspector(); await walk(e, pathTo(reach, best.x, best.y)); await delay(200); await battle(e, best.target);
    } else if (e.mv && dist(e, near) <= 8) {
      if (e.boss) return;                 // 수비장은 성문을 지킨다
      let target = [e.x, e.y], min = dist(e, near);
      for (const [x, y] of options) {
        const n = Math.abs(x - near.x) + Math.abs(y - near.y); if (n < min) { min = n; target = [x, y]; }
      }
      if (target[0] === e.x && target[1] === e.y) {
        S.focused = e.id; renderInspector(); log(`${e.name}, 성문 앞에서 방어 태세를 취합니다.`); await delay(240); return;
      }
      S.focused = e.id; renderInspector(); await walk(e, pathTo(reach, target[0], target[1]));
    }
  }
  async function endTurn() {
    if (S.busy || S.phase !== 'p' || S.over) return;
    if (S.origin && selected()) { selected().done = true; S.origin = null; }
    S.busy = true; S.phase = 'e'; S.mode = 'idle'; S.selected = null; S.target = null; S.reach = null; S.path = []; S.hover = null; S.threatFocus = null;
    log('황건적의 페이즈가 시작됩니다.'); renderAll();
    if (window.innerWidth <= 760) $('mapStage').scrollIntoView({ behavior: 'smooth', block: 'center' });
    await showPhase(true);
    for (const e of enemies()) { await enemyAction(e); if (checkEnd()) { S.busy = false; renderTurn(); return; } await delay(180); }
    S.turn++; S.phase = 'p'; S.units.forEach(u => u.done = false); S.focused = getUnit('liubei').hp > 0 ? 'liubei' : allyFighters()[0]?.id;
    log(`턴 ${S.turn}, 의병의 페이즈가 시작됩니다.`); renderAll(); await showPhase();
    if (npcAllies().length) notify('공손찬이 백마를 몰아 자동으로 돌격합니다.');
    await runNpcPhase();
    S.busy = false; renderAll(); saveGame();
  }
  function checkEnd() {
    if (S.over) return true;
    const won = BOSS_IDS.every(id => getUnit(id).hp <= 0), lost = DEFEAT_IDS.some(id => getUnit(id).hp <= 0);
    if (!won && !lost) return false;
    S.over = true; S.selected = null; S.mode = 'idle'; S.busy = false; S.origin = null;
    if (won) log('장보와 장량을 모두 베고 광종성을 함락했습니다.');
    else log('유비가 쓰러졌습니다. 의병을 다시 일으키세요.');
    safeWrite(SAVE_KEY, null); renderAll();
    showModal(won ? '광종성에 의병의 깃발이 서다' : '아직 성문은 열리지 않았다', won ? 'CHAPTER 02 · VICTORY' : 'CHAPTER 02 · DEFEAT', `<div class="result-intro"><div class="victory-emblem">${icon(won ? 'crown' : 'shield')}</div><h3>${won ? '쌍두목 장보·장량이 쓰러졌습니다.' : '유비가 쓰러졌습니다.'}</h3><p>${won ? `${S.turn}턴 만에 광종성을 함락했습니다.<br>황건적 본대의 거점을 무너뜨린 첫 대승입니다.` : '해자를 건너는 길은 성문 하나뿐입니다. 관우·공손찬의 기병은 다리에서,<br>노식의 치유는 후방에서 아껴 쓰며 다시 도전해 보세요.'}</p></div><div class="modal-actions"><button class="gold-button" data-modal-action="restart">${icon('reset')}다시 출격</button></div>`);
    return true;
  }
  function toggleGrid() { S.grid = !S.grid; $('gridToggle').setAttribute('aria-pressed', S.grid); drawOverlay(); sound(); }
  function toggleThreat() { S.threat = !S.threat; S.threatFocus = null; $('threatToggle').setAttribute('aria-pressed', S.threat); drawOverlay(); sound(); }
  function clampPan() {
    const r = $('mapStage').getBoundingClientRect(), keep = .35;
    const lx = r.width * (.5 - keep + S.zoom / 2), ly = r.height * (.5 - keep + S.zoom / 2);
    S.pan.x = Math.max(-lx, Math.min(lx, S.pan.x)); S.pan.y = Math.max(-ly, Math.min(ly, S.pan.y));
  }
  function applyTransform() { clampPan(); $('world').style.transform = `translate(${S.pan.x}px,${S.pan.y}px) scale(${S.zoom})`; $('zoomReset').textContent = `${Math.round(S.zoom * 100)}%`; $('zoomIn').disabled = S.zoom >= 1.8; $('zoomOut').disabled = S.zoom <= .8; placeActionMenu(); placeForecast(); }
  function zoomBy(delta) { S.zoom = Math.max(.8, Math.min(1.8, Math.round((S.zoom + delta) * 10) / 10)); applyTransform(); }
  function resetMap() { S.zoom = 1; S.pan = { x: 0, y: 0 }; applyTransform(); }

  function showModal(title, eyebrow, html) {
    $('modalTitle').textContent = title; $('modalEyebrow').textContent = eyebrow; $('modalBody').innerHTML = html;
    if (!$('appModal').open) $('appModal').showModal(); $('modalBody').scrollTop = 0;
  }
  function closeModal() { $('appModal').close(); }
  function codexCard(u, locked = false, formation = false) {
    const model = getUnit(u.id) || u;
    return `<button class="codex-card" data-${formation ? 'formation' : 'codex'}="${u.id}" aria-label="${u.name} ${formation ? '선택' : '카드 보기'}"><img src="${portrait(u)}" ${fallbackArt(u)} alt="${u.name}"><h3>${u.name}</h3><p>${u.shortRole}</p><span class="codex-state">${formation ? model.hp <= 0 ? '전투불능' : `${model.support ? '지원' : '출전'} · HP ${model.hp} / ${model.max} · ${model.done ? '행동 완료' : '대기'}` : 'ALLIED FORCE · Lv. ' + String(model.level || 1).padStart(2, '0')}</span></button>`;
  }
  function openPanel(name) {
    if (name === 'battle') { closeModal(); $('mapStage').focus({ preventScroll: true }); return; }
    if (name === 'guide') {
      showModal('성문을 여는 전술', 'TACTICAL FIELD GUIDE', `<p class="modal-intro">광종성은 해자와 성벽으로 둘러싸인 황건적 본거지입니다. 네 장수를 이끌고 성문을 열어 쌍두목 장보·장량을 꺾으세요. 공손찬은 자동으로 돌격합니다.</p><div class="guide-grid">${[['grass','평야 · 진군로','이동력 1 소모. 서쪽 들판에서 대형을 갖추고 성문을 향해 진격하세요.'],['tree','갈대밭 · 엄폐','이동력 2 소모, 회피 +15%. 궁병의 사격을 피해 갈대에 몸을 숨기세요.'],['link','해자 · 기병 통행 불가','이동력 3 소모, 방어 -1. 기병(관우·공손찬)은 해자를 건널 수 없습니다.'],['castle','성벽과 성문','성벽(D)은 어떤 방법으로도 통과 불가. 서쪽 성문(g)으로만 성 안에 들어갈 수 있습니다.'],['flag','성 안 광장 · 쌍두목','방어 +1, 회피 +10%. 장보와 장량이 모두 쓰러져야 승리합니다.'],['plus','경험치 · 공적의 기록','공격 1회당 10 EXP, 적 처치 시 +18, 두목 격파 시 +50. 100 EXP마다 레벨업합니다.']].map(([i,t,p]) => `<div class="guide-card">${icon(i)}<h3>${t}</h3><p>${p}</p></div>`).join('')}</div><div class="credits-note"><strong>이동 → 공격 → 행동 완료</strong><br>장수를 클릭하면 파란색 이동 범위가 표시되고, 적이 닿을 수 있는 칸은 주황색으로 표시됩니다. 이동한 후 캐릭터 옆 메뉴에서 공격·아이템·대기를 고르세요. 지도는 드래그로 움직이고, 우클릭이나 Esc로 이동을 되돌릴 수 있습니다.<br>속도가 상대보다 4 이상 높으면 추가 공격합니다. 치명타 피해는 3배입니다.<br>노식(힐러)과 공손찬(기병)도 직접 조작할 수 있는 출격 장수입니다. 노식은 2칸 안의 부상자를 회복하고, 공손찬은 빠른 이동력으로 성문을 돌파하세요.</div><div class="shortcut-list"><span><kbd>1–${ALLY_IDS.length}</kbd>장수 선택</span><span><kbd>G</kbd>격자</span><span><kbd>V</kbd>위협 범위</span><span><kbd>SPACE</kbd>턴 종료</span><span><kbd>ESC</kbd>취소</span></div><div class="modal-actions"><button class="gold-button" data-modal-action="close">전장으로 돌아가기 ${icon('arrow')}</button></div>`);
    } else if (name === 'formation') {
      showModal('광종성 공략 · 출격 편성', 'GUANGZONG · 4 COMMANDERS + AUTO SUPPORT', `<p class="modal-intro">유비(검병)·관우(기병)·장비(창병)·노식(힐러)을 직접 조작합니다. <b>공손찬(기병)은 자동 지원</b>으로, 매 턴 가장 약한 적을 향해 백마를 몰아 돌격합니다.</p><div class="modal-roster">${INITIAL_UNITS.filter(u=>u.team==='p').map(u=>codexCard(u,false,true)).join('')}</div>`);
    } else if (name === 'codex') {
      showModal('광종성 · 장수 도감', `HERO ARCHIVE · 05 / 05`, `<p class="modal-intro">출격 장수 다섯 명의 카드를 눌러 자세히 살펴보세요. <b>공손찬은 자동 지원</b>입니다.</p><div class="modal-roster">${INITIAL_UNITS.filter(u=>u.team==='p').map(u=>codexCard(u)).join('')}</div>`);
    } else if (name === 'story') {
      showModal('제2장 · 광종성 공략', 'THE CHRONICLES · CHAPTER 02', `<div class="story-quote">성문 하나를 열면,<br>황건의 본대가 무너진다.</div><div class="story-section"><h3>광종성, 황건적 본대</h3><p>탁군에서 정원지를 꺾은 의병은 노식의 지휘 아래 광종성으로 향합니다. 성벽 안에는 황건적 본대가 웅크리고 있고, 성문 앞에는 깊은 해자가 놓여 있습니다.</p><p>대현량사 장각과 두 동생 장량·장보가 성을 지키고, 파재와 황건적 정예부대가 성문을 메웁니다. 노식의 치유와 공손찬의 백마 기병이 뒤를 받치니, 이제 성문을 열 시간입니다.</p></div><div class="credits-note"><strong>제2장 임무</strong> · 쌍두목 장보·장량 격파<br>아군 3명 출격 · 노식·공손찬 지원 · 해자는 기병 통행 불가</div><div class="modal-actions"><button class="gold-button" data-modal-action="close">전장으로 돌아가기 ${icon('arrow')}</button></div>`);
    } else if (name === 'settings') {
      showModal('전장 설정', 'GAME SETTINGS', `<div class="setting-row"><div><h3>전투 효과음</h3><p>선택, 타격, 회복 시 작은 효과음을 재생합니다.</p></div><button class="toggle-switch" role="switch" data-setting="sound" aria-label="전투 효과음" aria-checked="${settings.sound}"></button></div><div class="setting-row"><div><h3>전술 힌트</h3><p>이동·공격 시 상황별 안내 문구를 표시합니다.</p></div><button class="toggle-switch" role="switch" data-setting="tips" aria-label="전술 힌트" aria-checked="${settings.tips}"></button></div><div class="setting-row"><div><h3>전투 애니메이션</h3><p>페이즈 전환과 이동, 전투 연출을 재생합니다.</p></div><button class="toggle-switch" role="switch" data-setting="motion" aria-label="전투 애니메이션" aria-checked="${settings.motion}"></button></div><div class="credits-note">진행 상황은 현재 브라우저에 자동 저장됩니다.</div><div class="modal-actions"><button class="outline-button" data-modal-action="restart-confirm">${icon('reset')} 임무 재시작</button><button class="gold-button" data-modal-action="close">설정 완료</button></div>`);
    } else if (name === 'credits') {
      showModal('작은 타일, 커다란 이야기', 'ART & ASSET CREDITS', `<p class="modal-intro">요청하신 <a href="https://github.com/mizael107/2d-assets" target="_blank" rel="noopener noreferrer">mizael107/2d-assets</a> 저장소에서 실제 타일과 소품을 가져와 이번 광종성 전장에 적용했습니다.</p><div class="credits-pack"><span>CHARACTER PIXEL ART (검병·기병·창병·궁병)</span><h3>OATHBOUND 유닛 도트 — 이 게임용 오리지널</h3><p>병종이 한눈에 보이도록 40×48 도트로 직접 그린 유닛입니다. 검+방패 검병, 말을 탄 기병, 긴 창병, 활 궁병, 지팡이 힐러, 왕관 두목.<br>6배 확대해 지도 토큰과 카드 일러스트로 사용합니다.</p></div><div class="credits-pack"><span>TREES · ROCKS · CAMPS</span><h3>Medieval RTS — Kenney</h3><p>수림의 침엽수와 바위, 갈대밭 수풀, 성 안 막사와 사령탑에 사용했습니다.<br>64×64 스프라이트를 잘라 전장에 조합했습니다.</p><div class="credits-links"><a href="https://github.com/mizael107/2d-assets/tree/main/fantasy/medieval-rts" target="_blank" rel="noopener noreferrer">사용한 저장소</a><a href="https://kenney.nl/assets/medieval-rts" target="_blank" rel="noopener noreferrer">원작자 페이지</a><a href="assets/medieval/LICENSE-Kenney-Medieval-RTS.txt" target="_blank" rel="noopener noreferrer">CC0 라이선스</a></div></div><div class="credits-pack"><span>STONE FLOOR · GATE TILES</span><h3>Tiny Town — Kenney</h3><p>성이의 돌바닥과 성문 타일에 사용했습니다.<br>원본 16×16 타일을 조합하고 지도의 색상 팔레트를 조정했습니다.</p><div class="credits-links"><a href="https://github.com/mizael107/2d-assets/tree/main/fantasy/tiny-town" target="_blank" rel="noopener noreferrer">사용한 저장소</a><a href="https://kenney.nl/assets/tiny-town" target="_blank" rel="noopener noreferrer">원작자 페이지</a><a href="assets/tiles/LICENSE-Tiny-Town.txt" target="_blank" rel="noopener noreferrer">CC0 라이선스</a></div></div><div class="credits-pack"><span>YELLOW TURBAN CAMP · TENT · WAGON · BARREL</span><h3>Tent / Caravan / Wooden barrel — OpenGameArt (CC0)</h3><p>광종성 성 안 진영의 천막, 마차, 통에 사용했습니다. 벡터 원본을 지도 팔레트에 맞춰 다시 칠하고 크기를 조정했습니다.</p><div class="credits-links"><a href="https://github.com/mizael107/2d-assets/tree/main/fantasy/oga-tent" target="_blank" rel="noopener noreferrer">Tent</a><a href="https://github.com/mizael107/2d-assets/tree/main/fantasy/oga-tent-green" target="_blank" rel="noopener noreferrer">Tent (Green)</a><a href="https://github.com/mizael107/2d-assets/tree/main/fantasy/oga-caravan" target="_blank" rel="noopener noreferrer">Caravan</a><a href="https://github.com/mizael107/2d-assets/tree/main/fantasy/oga-wooden-barrel" target="_blank" rel="noopener noreferrer">Wooden barrel</a></div></div><div class="credits-note">세 팩 모두 원작자 페이지에서 CC0 표기를 확인했습니다.<br>지도 배치, 성벽과 성문, 해자, 흙길, UI는 이 프로토타입을 위해 별도로 제작했습니다. 캐릭터 카드는 Kenney Medieval RTS 스프라이트를 확대·재조합해 만들었고, 예전에 그린 SVG 초상화는 이미지 로드 실패 시의 대체 이미지로 남겨 두었습니다. 유료 에셋이나 원작 게임의 이미지는 사용하지 않았습니다.</div>`);
    } else if (name === 'log') {
      showModal('광종성의 전투 기록', `BATTLE JOURNAL · TURN ${String(S.turn).padStart(2,'0')}`, `<p class="modal-intro">가장 최근의 기록부터 표시합니다.</p>${S.logs.slice().reverse().map(l=>`<div class="log-entry"><span>TURN ${String(l.turn).padStart(2,'0')}</span><span>${l.msg}</span></div>`).join('')}`);
    }
  }
  function showCard(id) {
    const u = INITIAL_UNITS.find(u=>u.id===id); if (!u) return;
    showModal(u.name, `HERO CARD · ${u.en}`, `<div style="display:flex;align-items:center;gap:22px"><img src="${portrait(u)}" ${fallbackArt(u)} alt="${u.name}" style="width:43%;height:220px;object-fit:contain;background:radial-gradient(ellipse,#98a16619,transparent 70%)"><div><span class="eyebrow">ALLIED FORCE</span><h3 style="font-size:16px;margin-top:12px">${u.role}</h3><p style="margin-top:10px">${u.bio}</p></div></div><div class="unit-stats" style="padding-top:22px;border-top:1px solid #54624466"><div class="unit-stat"><span>레벨</span><b>${u.level}</b></div><div class="unit-stat"><span>경험치</span><b>${u.exp}<small style="font-size:9px;opacity:.6">/100</small></b></div><div class="unit-stat"><span>생명력</span><b>${u.max}</b></div><div class="unit-stat"><span>${u.magic?'마력':'공격'}</span><b>${u.atk}</b></div><div class="unit-stat"><span>방어</span><b>${u.def}</b></div><div class="unit-stat"><span>이동</span><b>${u.mv}</b></div></div><div class="credits-note">사거리 ${fmtRange(u)} · 속도 ${u.spd}${u.fly?' · 비행: 수림과 수풀을 자유롭게 통과':''}${u.magic?' · 마법: 방어의 절반을 무시':''}${u.heal?` · 치유: ${healRange(u)}칸 내 아군의 HP 8 회복`:''}<br>성장률 · HP ${growthOf(u).hp}% · 공격 ${growthOf(u).atk}% · 방어 ${growthOf(u).def}% · 속도 ${growthOf(u).spd}%</div><div class="modal-actions"><button class="outline-button" data-modal-action="codex">도감으로</button><button class="gold-button" data-formation="${u.id}">전장에서 선택 ${icon('arrow')}</button></div>`);
  }
  function restartConfirm() {
    if (S.busy) return notify('현재 행동이 끝난 뒤 재시작할 수 있습니다.');
    showModal('다시, 광종성 공략', 'RESTART CHAPTER', '<p>제2장 광종성 공략의 진행 상황을 초기화하고 처음부터 시작할까요?</p><div class="modal-actions"><button class="outline-button" data-modal-action="close">계속 플레이</button><button class="gold-button" data-modal-action="restart">처음부터 출격</button></div>');
  }
  function restart() {
    if (S.busy) return;
    S = freshState(); safeWrite(SAVE_KEY, null); $('gridToggle').setAttribute('aria-pressed','false'); $('threatToggle').setAttribute('aria-pressed','false');
    $('lastLog').textContent = '광종성 아래에 당도했습니다.'; closeModal(); resetMap(); renderAll(); saveGame(); notify('제2장 · 광종성 공략을 다시 시작합니다.');
  }

  $('world').addEventListener('click', event => {
    if (event.target.closest('#actionMenu')) return;
    if (performance.now() < suppressClickUntil || S.busy || S.phase !== 'p' || S.over) return;
    const node = event.target.closest('[data-unit]'), point = node ? (()=>{const u=getUnit(node.dataset.unit);return [u.x,u.y]})() : cellFromEvent(event);
    const [x,y] = point; if (!inBounds(x,y)) return;
    const occupant = at(x,y), u = selected();
    if (S.mode==='attack' && occupant?.team==='e' && u && inRange(u,dist(u,occupant))) {
      if (event.pointerType==='touch' && S.previewId!==occupant.id) { S.previewId=occupant.id; renderPreview(); drawOverlay(); return; }
      S.target=occupant.id; confirmAttack(); return;
    }
    if (S.mode==='attack' && occupant?.team==='e') { notify('사거리 밖의 적입니다. 사거리 안의 적을 선택하세요.'); return; }
    if (S.mode==='heal' && occupant?.team==='p') { healUnit(occupant); return; }
    if (occupant?.team==='p') {
      if (S.mode==='move' && occupant.id===S.selected) moveTo(x,y);
      else selectUnit(occupant.id,true);
      return;
    }
    if (occupant?.team==='e') { focusEnemy(occupant.id);return; }
    if (S.mode==='move' && u && S.reach?.costs.has(keyOf(x,y))) { moveTo(x,y);return; }
    const t=terrainAt(x,y);inspectTerrain(x,y);
    if (S.mode==='action') notify('캐릭터 옆 메뉴에서 행동을 선택하세요. 우클릭으로 이동을 취소할 수 있습니다.');
    else if (t.move==='불가') notify(t.desc);
    else if (S.mode==='move') notify('이동 범위 밖입니다. 파란 칸 또는 주황 칸을 선택하세요.');
    else if (S.mode==='attack') notify('공격할 적을 선택하세요. 우클릭 또는 Esc로 돌아갑니다.');
  });
  $('world').addEventListener('mousemove', event => {
    if (panDrag?.active) return;
    const [x,y]=cellFromEvent(event); if (!inBounds(x,y)) return;
    if (S.hover && S.hover[0]===x && S.hover[1]===y) return;
    S.hover=[x,y];inspectTerrain(x,y);S.path=[];updatePreview(x,y);
    if (S.mode==='move' && S.reach?.costs.has(keyOf(x,y)) && (!at(x,y)||at(x,y).id===S.selected)) S.path=pathTo(S.reach,x,y);
    drawOverlay();
  });
  $('mapStage').addEventListener('mouseleave',()=>{ S.hover=null;S.path=[];S.previewId=null;renderPreview();drawOverlay(); });
  $('mapStage').addEventListener('contextmenu',event=>{event.preventDefault();cancelAction();});
  $('partyRoster').addEventListener('click',event=>{const card=event.target.closest('[data-ally]');if(card)selectUnit(card.dataset.ally,true);});
  $('endTurn').onclick=endTurn;
  $('actionMenu').addEventListener('click',event=>{event.stopPropagation();const b=event.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;if(a==='attack')menuAttack();else if(a==='skill')menuSkill();else if(a==='item')menuItem();else if(a==='wait')finishAction();else if(a==='cancel')cancelAction();});
  $('gridToggle').onclick=toggleGrid; $('threatToggle').onclick=toggleThreat;
  $('zoomIn').onclick=()=>zoomBy(.1); $('zoomOut').onclick=()=>zoomBy(-.1); $('zoomReset').onclick=resetMap;
  $('focusMap').onclick=()=>{resetMap();notify('전장 지도를 원래 위치로 되돌렸습니다.');};
  document.querySelectorAll('[data-panel]').forEach(button=>button.addEventListener('click',()=>openPanel(button.dataset.panel)));
  $('closeModal').onclick=closeModal;
  $('appModal').addEventListener('click',event=>{if(event.target===$('appModal')){const r=$('appModal').getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeModal();}});
  $('modalBody').addEventListener('click',event=>{
    const action=event.target.closest('[data-modal-action]')?.dataset.modalAction;
    if(action==='close')closeModal();else if(action==='codex')openPanel('codex');else if(action==='restart-confirm')restartConfirm();else if(action==='restart')restart();
    const formation=event.target.closest('[data-formation]');if(formation){closeModal();selectUnit(formation.dataset.formation,true);if(window.innerWidth<=760)$('mapStage').scrollIntoView({behavior:'smooth',block:'center'});}
    const card=event.target.closest('[data-codex]');if(card)showCard(card.dataset.codex);
    const setting=event.target.closest('[data-setting]');if(setting){const key=setting.dataset.setting;settings[key]=!settings[key];setting.setAttribute('aria-checked',settings[key]);safeWrite(SETTINGS_KEY,settings);if(key==='sound')sound();}
  });
  document.addEventListener('keydown',event=>{
    if($('appModal').open||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName))return;
    if(event.key==='Escape'){event.preventDefault();cancelAction();return;}
    if(event.code==='Space'){event.preventDefault();endTurn();return;}
    if(event.key.toLowerCase()==='g'){toggleGrid();return;}
    if(event.key.toLowerCase()==='v'){toggleThreat();return;}
    if(/^[1-9]$/.test(event.key)&&Number(event.key)<=ALLY_IDS.length){event.preventDefault();selectUnit(ALLY_IDS[Number(event.key)-1],true);return;}
    const direction={w:[0,26],a:[26,0],s:[0,-26],d:[-26,0],ArrowUp:[0,26],ArrowLeft:[26,0],ArrowDown:[0,-26],ArrowRight:[-26,0]}[event.key];
    if(direction){event.preventDefault();S.pan.x+=direction[0];S.pan.y+=direction[1];applyTransform();}
  });
  $('mapStage').addEventListener('wheel',event=>{event.preventDefault();zoomBy(event.deltaY>0?-.1:.1);},{passive:false});
  $('mapStage').addEventListener('pointerdown',event=>{
    if((event.button===0||event.button===1)&&!event.target.closest('.map-toggle-group,.map-focus-button,.action-pop')){if(event.button===1)event.preventDefault();panDrag={x:event.clientX,y:event.clientY,px:S.pan.x,py:S.pan.y,active:false,id:event.pointerId};}
  });
  $('mapStage').addEventListener('pointermove',event=>{
    if(!panDrag)return;const dx=event.clientX-panDrag.x,dy=event.clientY-panDrag.y;
    if(panDrag.active||Math.abs(dx)+Math.abs(dy)>6){panDrag.active=true;$('mapStage').classList.add('is-panning');$('mapStage').setPointerCapture(event.pointerId);S.pan.x=panDrag.px+dx;S.pan.y=panDrag.py+dy;applyTransform();}
  });
  const stopDrag=()=>{if(panDrag?.active)suppressClickUntil=performance.now()+200;panDrag=null;$('mapStage').classList.remove('is-panning');};
  $('mapStage').addEventListener('pointerup',stopDrag);$('mapStage').addEventListener('pointercancel',stopDrag);
  window.addEventListener('beforeunload',saveGame);
  const art=document.querySelector('.map-art');const artReady=()=>$('mapLoading').classList.add('loaded');if(art.complete)artReady();else art.addEventListener('load',artReady,{once:true});
  renderAll();inspectTerrain(4,7);applyTransform();
  if(saved && !saved.over)setTimeout(()=>notify('저장된 제2장 전투를 이어서 진행합니다.'),800);
  // A small, read-only inspection surface for local, automated gameplay checks.
  window.Oathbound = { getState:()=>structuredClone({...S,reach:null}), terrain:MAP.slice(), select:selectUnit, reachOf:id=>[...reachable(getUnit(id)).costs.keys()], grantExp:(id,kind)=>grantExp(getUnit(id),kind) };
})();
