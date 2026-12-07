'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const MW = 18, MH = 10, CW = 32, W = MW * CW, H = MH * CW;
  // 그래픽 분위기: 챕터마다 다른 색 그레이딩(따뜻한 아침 / 차가운 성 아래).
  const GRADE = {
    warm: { tone: 'saturate(1.06) brightness(1.01) sepia(.04)', vignette: null, accent: '#e8d190' },
    cold: { tone: 'saturate(.92) brightness(.97) hue-rotate(3deg)', vignette: null, accent: '#b9c6d4' }
  };
  // 공용 지형. 챕터별 지형(성벽 D, 성문 g, 광장 c, 해자 w)은 stage.terrain에 덧붙인다.
  const TERRAIN = {
    '.': { name: '평야', icon: 'grass', move: 1, def: 0, evade: 0, desc: '평지. 모든 장수가 이동력 1로 움직입니다.' },
    f: { name: '갈대밭', icon: 'tree', move: 2, def: 0, evade: 15, desc: '이동력 2를 쓰고 회피 +15%를 얻습니다. 갈대에 몸을 숨기고 성벽에 다가가세요.' },
    '#': { name: '수림', icon: 'tree', move: '불가', def: 0, evade: 0, desc: '빽빽한 수림은 어떤 장수도 통과할 수 없습니다.' },
    w: { name: '해자', icon: 'link', move: 3, def: -1, evade: 0, desc: '이동력 3 소모, 방어 -1. 기병은 해자를 건널 수 없습니다.' },
    D: { name: '성벽', icon: 'castle', move: '불가', def: 0, evade: 0, desc: '광종성의 성벽. 성문(g)으로만 성 안에 들어갈 수 있습니다.' },
    g: { name: '성문', icon: 'castle', move: 1, def: 1, evade: 0, desc: '광종성 서쪽 성문. 여기로 성 안에 들어갈 수 있습니다.' },
    c: { name: '성 안 광장', icon: 'flag', move: 1, def: 1, evade: 10, desc: '광종성 안 광장. 방어 +1, 회피 +10%. 사방에 황건의 깃발이 꽂혀 있습니다.' }
  };

  // ---------------------------------------------------------------- 장수 카탈로그
  // 모든 장수는 여기 한 곳에서만 정의하고, 챕터는 id로 소환한다.
  // hp·공격·방어·속도·이동·사거리 순. 뒤의 extra가 병종·레벨·초상화·AI 성격을 결정한다.
  const DEFS = {
    // 아군 — 도원결의 세 형제
    liubei:   ['유비', 'LIU BEI', '인의 검병', 'sword', 30, 15, 5, 8, 5, [1, 1], { lord: true, shortRole: '검병', level: 3, bio: '도원결의의 맏형. 검 한 자루로 형제와 백성을 지킨다.' }],
    guanyu:   ['관우', 'GUAN YU', '의절의 기병', 'horse', 29, 16, 6, 9, 5, [1, 1], { mounted: true, shortRole: '기병', level: 3, bio: '청룡언월도를 든 기병. 형제에 대한 의리가 깊다.' }],
    zhangfei: ['장비', 'ZHANG FEI', '맹렬한 창병', 'skill', 36, 18, 4, 5, 4, [1, 1], { shortRole: '창병', level: 3, bio: '장팔사모를 휘두르는 맹장. 성난 고함 한 번이면 적진이 흔들린다.' }],
    luzhi:    ['노식', 'LU ZHI', '학식의 힐러', 'heart', 22, 6, 4, 6, 4, [1, 1], { support: true, heal: 12, healRange: 2, shortRole: '힐러', level: 5, bio: '한실의 대학자이자 노장. 부상병을 거두며 의병을 이끈다.' }],
    gongsun:  ['공손찬', 'GONGSUN ZAN', '백마의 기병 · 자동', 'horse', 30, 14, 5, 10, 6, [1, 1], { npc: true, support: true, mounted: true, shortRole: '기병', level: 5, bio: '백마를 타고 황건을 몰아낸 유주 자사. 맹렬하지만 혼자만 빠르다.' }],
    // 황건적 본대 — 광종성
    jiao:   ['장각', 'ZHANG JIAO', '대현량사 · 황건적 우두머리', 'wand', 40, 11, 5, 7, 4, [1, 2], { team: 'e', magic: true, level: 8, shortRole: '대현량사' }],
    liang:  ['장량', 'ZHANG LIANG', '인공장군 · 광종성 수비장', 'crown', 46, 12, 4, 5, 0, [1, 2], { team: 'e', boss: true, level: 7, shortRole: '인공장군' }],
    bao:    ['장보', 'ZHANG BAO', '지공장군 · 광종성 수비장', 'crown', 44, 13, 4, 5, 0, [1, 1], { team: 'e', boss: true, level: 7, shortRole: '지공장군' }],
    bozai:  ['파재', 'BO CAI', '황건적 · 무리', 'shield', 26, 10, 4, 4, 3, [1, 1], { team: 'e', level: 5, shortRole: '황건적 무리' }],
    elite1: ['황건적 정예', 'ELITE', '황건적 · 정예부대', 'sword', 20, 11, 4, 5, 4, [1, 1], { team: 'e', level: 4, shortRole: '정예부대' }],
    elite2: ['황건적 궁병', 'ARCHER', '황건적 · 활잡이', 'bow', 18, 11, 3, 6, 4, [2, 2], { team: 'e', level: 4, shortRole: '궁병' }],
    elite3: ['황건적 정예', 'ELITE', '황건적 · 정예부대', 'sword', 20, 11, 4, 5, 4, [1, 1], { team: 'e', level: 4, shortRole: '정예부대' }],
    // 황건적 본대 — 탁군 평야(제1장)
    deng:      ['등무', 'DENG MAO', '황건적 · 거병대장', 'shield', 24, 9, 5, 4, 3, [1, 1], { team: 'e', level: 5, shortRole: '황건적 대장' }],
    zhengyuan: ['정원지', 'ZHENG YUANZHI', '황건적 · 좌장군', 'crown', 38, 10, 5, 5, 0, [1, 2], { team: 'e', boss: true, level: 6, shortRole: '거병 두목' }],
    bandit1:   ['황건적 보병', 'YELLOW TURBAN', '황건적 · 보병', 'sword', 18, 8, 3, 4, 4, [1, 1], { team: 'e', level: 2, shortRole: '보병' }],
    bandit2:   ['황건적 보병', 'YELLOW TURBAN', '황건적 · 보병', 'sword', 18, 8, 3, 4, 4, [1, 1], { team: 'e', level: 2, shortRole: '보병' }],
    bandit3:   ['황건적 보병', 'YELLOW TURBAN', '황건적 · 보병', 'sword', 18, 8, 3, 4, 4, [1, 1], { team: 'e', level: 2, shortRole: '보병' }],
    archer1:   ['황건적 궁병', 'YELLOW BOWMAN', '황건적 · 궁병', 'bow', 16, 7, 2, 5, 4, [2, 2], { team: 'e', level: 3, shortRole: '궁병' }],
    archer2:   ['황건적 궁병', 'YELLOW BOWMAN', '황건적 · 궁병', 'bow', 16, 7, 2, 5, 4, [2, 2], { team: 'e', level: 3, shortRole: '궁병' }]
  };
  // 초상화(카드·토큰)는 같은 병종끼리 공유한다.
  const PORTRAIT = {
    liubei: 'liubei', guanyu: 'guanyu', zhangfei: 'zhangfei', luzhi: 'luzhi', gongsun: 'gongsun',
    jiao: 'jiao', liang: 'liang', bao: 'bao', bozai: 'bozai',
    elite1: 'elite', elite2: 'archer', elite3: 'elite',
    deng: 'elite', zhengyuan: 'liang', bandit1: 'elite', bandit2: 'elite', bandit3: 'elite', archer1: 'archer', archer2: 'archer'
  };
  const unitDef = (id, snap = null, stage = null) => {
    const d = DEFS[id];
    if (!d) return null;
    const [name, en, role, roleIcon, hp, atk, def, spd, mv, range, extra] = d;
    const base = {
      id, name, en, role, roleIcon, hp, max: hp, atk, def, spd, mv, range,
      x: 0, y: 0, team: 'p', done: false, portrait: PORTRAIT[id] || id,
      level: 1, exp: 0, gains: {}, ...extra
    };
    if (!snap) return base;
    // 이어하기: 위치·HP·레벨·경험치·성장만 세이브에서 이어받고, 병종·AI 성격은 정의를 따른다.
    return {
      ...base,
      ...(() => {
        const spawn = stage.units.find(([sid]) => sid === id) || [null, base.x, base.y];
        const x = Number.isFinite(snap.x) ? snap.x : spawn[1], y = Number.isFinite(snap.y) ? snap.y : spawn[2];
        const blocked = !(x >= 0 && x < MW && y >= 0 && y < MH) || ['#', 'D'].includes(stage.map[y]?.[x]);
        return blocked ? { x: spawn[1], y: spawn[2] } : { x, y };
      })(),
      hp: snap.hp === 0 ? 0 : Math.min(base.max, Math.max(1, Number.isFinite(snap.hp) ? snap.hp : base.max)),
      level: Number.isFinite(snap.level) ? snap.level : base.level,
      exp: Number.isFinite(snap.exp) ? snap.exp : 0,
      gains: snap.gains && typeof snap.gains === 'object' ? { ...snap.gains } : {}
    };
  };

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

  // ---------------------------------------------------------------- 챕터(스테이지) 정의
  // 지금은 챕터를 하나씩 골라 플레이하고, 나중에 이어지는 스토리 모드로 묶을 예정입니다.
  // 전장 데이터 위에 올릴 유닛 목록만 갈아 끼우면 새 챕터가 됩니다.
  const CHAPTERS = [
    {
      id: 'ch1', no: '01', en: 'THE OATH IN THE REEDS', ko: '제1장 · 도원결의', title: '탁군 평야', subtitle: '도를 나누어 의를 맺다',
      brief: '탁군 평야에 황건적 거병이 웅크리고 있습니다. 도원결의를 맺은 세 형제가 의병을 이끌고 정원지의 본진을 깨뜨려야 합니다.',
      location: ['탁군 평야', '갈대밭 의병 진지'], weather: '맑음', grade: 'warm', icon: 'grass', image: 'assets/plains-ch1.png',
      map: [
        '##################',
        '###...f......f.###',
        '##..f.f...ccc...##',
        '#.....f..ccc.f..#.',
        '#..f.....f.c..f..#',
        '#....f..f...f....#',
        '#...f.....f...ff.#',
        '##....f.........##',
        '###..f.f.....f.###',
        '##################'
      ],
      labels: [
        { cls: 'plains-label', ko: '탁군 평야', en: 'Ta Kün Plain', at: [16, 30] },
        { cls: 'forest-label', ko: '갈대 수림', en: 'Reed Swale', at: [9, 22] },
        { cls: 'kingdom-label', ko: '황건적 · 거병 본진', icon: 'flag', at: [61, 14] },
        { cls: 'landing-label', ko: '도원결의 · 의병 진지', icon: 'flag', at: [22, 82] }
      ],
      // 지도에 미리 심는 유닛: id는 DEFS 키, 좌표만 챕터가 정한다.
      units: [
        ['liubei', 4, 7], ['guanyu', 5, 7], ['zhangfei', 3, 7],
        ['zhengyuan', 11, 3], ['deng', 14, 4],
        ['bandit1', 8, 7], ['bandit2', 9, 5], ['bandit3', 11, 5], ['archer1', 12, 6], ['archer2', 6, 4]
      ],
      party: ['liubei', 'guanyu', 'zhangfei'],
      boss: ['zhengyuan'], bossName: '정원지 격파', bossLine: '거병 두목 정원지를 베어 황건의 발흥을 꺾습니다.',
      defeat: ['liubei'],
      winTitle: '평야의 황건이 흩어지다', winHead: '정원지가 쓰러졌습니다.', winEmblem: 'crown',
      loseTitle: '의병이 땅에 엎드리다', loseHead: '유비가 쓰러졌습니다.', winLog: '정원지를 베고 탁군 평야를 되찾았습니다.',
      goalNote: '승리: 거병 두목 정원지 격파',
      storyQuote: '도를 나누면,<br>목숨도 함께 나눈다.',
      storyTitle: '탁군 평야, 도원결의',
      story: [
        ['갈대밭에서 피어난 맹세', '낙타와 말이 오가는 탁군 평야에 황건적 거병이 들불처럼 번집니다. 유비·관우·장비 세 사람은 복숭아꽃 아래에서 의를 맺고, 백성을 지키는 첫 깃발을 세웁니다.'],
        ['정원지의 대로', '거병대장 정원지는 되와 말로 평야를 삼키려 합니다. 갈대밭은 회피 +15%의 엄폐가 되고, 동쪽 수림은 우회로를 막습니다.'],
        ['빛을 가다듬으며', '이 전장은 지금의 픽셀 유닛과 조경으로 다시 그린 평야입니다. 관우의 언월도와 장비의 창이 갈대 사이에서 길을 엽니다.']
      ],
      guide: [
        ['grass', '평야 · 진군로', '이동력 1 소모. 서쪽 갈대밭에서 병력을 정비하고 동쪽 본진으로 밀어붙이세요.'],
        ['tree', '갈대밭 · 엄폐', '이동력 2 소모, 회피 +15%. 관우·장비를 미끼로 세우고 유비를 옆에 붙이세요.'],
        ['flag', '황건 본진', '거병 본진 앞에서 방어 +1, 회피 +10%. 정원지는 2칸 사거리에서 부式(부적)을 날립니다.'],
        ['castle', '수림 경계', '지도 네 면의 수림은 통행 불가. 동쪽 본진과 서쪽 의병 진지를 잇는 길은 중앙 한 줄뿐입니다.']
      ],
      tips: ['유비를 맨 앞에 세우고 관우·장비가 측면을 지키면 정원지의 부式을 버틸 수 있습니다.', '궁병은 2칸 사거리에서 갈대밭 회피를 받으므로 먼저 눈을 붙이세요.'],
      outcome: [
        ['정원지 격파', '탁군 평야의 거병 본진이 무너졌습니다.'],
        ['의병의 깃발', '갈대밭에 의병의 깃발이 서고, 형제의 이름이 평야에 알려집니다.'],
        ['다음 장', '제2장 · 광종성 공략에서 의병은 성문 앞에 섭니다.']
      ]
    },
    {
      id: 'ch2', no: '02', en: 'THE FALL OF GUANGZONG', ko: '제2장 · 황건적 본대', title: '광종성 공략', subtitle: '성안에 웅크린 쌍두목 장보·장량',
      brief: '성벽에 갇힌 황건적 본대, 쌍두목 장보·장량을 베어 광종성의 성문을 열어야 합니다.',
      location: ['광종성', '서문 앞 의병 진지'], weather: '흐림', grade: 'cold', icon: 'castle', image: 'assets/plains-map.png',
      map: [
        '##################',
        '#.........w.DDDDD#',
        '#..f......w.DcccD#',
        '#.....f.f.w.DcccD#',
        '#.f..f....w.DcccD#',
        '#...........DcccD#',
        '#......f....gcccD#',
        '#.f.....f.w.DcccD#',
        '#.....f...w.DDDDD#',
        '##################'
      ],
      labels: [
        { cls: 'plains-label', ko: '광종성', en: 'Guangzong', at: [25.5, 44] },
        { cls: 'forest-label', ko: '의병 수림', en: 'Levy Wood', at: [9, 52] },
        { cls: 'kingdom-label', ko: '광종성 · 황건 본대', icon: 'flag', at: [63.5, 12.5] },
        { cls: 'landing-label', ko: '의병 진지', icon: 'flag', at: [30.5, 85] }
      ],
      units: [
        ['liubei', 3, 7], ['guanyu', 2, 8], ['zhangfei', 4, 8], ['luzhi', 2, 6], ['gongsun', 4, 6],
        ['jiao', 15, 4], ['liang', 14, 6], ['bao', 13, 5], ['bozai', 13, 3],
        ['elite1', 11, 4], ['elite2', 9, 3], ['elite3', 8, 7]
      ],
      party: ['liubei', 'guanyu', 'zhangfei', 'luzhi'],
      boss: ['bao', 'liang'], bossName: '장보 · 장량 격파', bossLine: '쌍두목을 모두 베어 광종성의 성문을 엽니다.',
      defeat: ['liubei'],
      winTitle: '광종성에 의병의 깃발이 서다', winHead: '쌍두목 장보·장량이 쓰러졌습니다.', winEmblem: 'crown',
      loseTitle: '아직 성문은 열리지 않았다', loseHead: '유비가 쓰러졌습니다.', winLog: '장보와 장량을 모두 베고 광종성을 함락했습니다.',
      goalNote: '승리: 쌍두목 장보·장량 격파',
      storyQuote: '성문 하나를 열면,<br>황건의 본대가 무너진다.',
      storyTitle: '광종성, 황건적 본대',
      story: [
        ['성문 앞의 의병', '탁군에서 정원지를 꺾은 의병은 노식의 지휘 아래 광종성으로 향합니다. 성벽 안에는 황건적 본대가 웅크리고, 장각의 제자 장보·장량이 쌍두목으로 버팁니다.'],
        ['해자와 성벽', '해자는 기병이 건널 수 없어 관우·공손찬은 돌아가야 합니다. 성문은 하나뿐, 노식의 치유가 성문 공략의 열쇠입니다.'],
        ['쌍두목의 버티기', '장보·장량은 움직이지 않고 성문을 지킵니다. 세 형제가 둘러싸 한 턴에 몰아치는 것이 정답입니다.']
      ],
      guide: [
        ['grass', '평야 · 진군로', '이동력 1 소모. 해자를 피해 성문(g) 쪽으로 붙으세요.'],
        ['tree', '갈대밭 · 엄폐', '이동력 2 소모, 회피 +15%. 성벽 아래 갈대밭에 몸을 숨기세요.'],
        ['link', '해자 · 기병 통행 불가', '이동력 3 소모, 방어 -1. 기병(관우·공손찬)은 해자를 건널 수 없습니다.'],
        ['castle', '성문 · 유일한 입구', '성문은 하나뿐입니다. 노식의 회복을 받으며 셋이 동시에 돌입하세요.']
      ],
      tips: ['기병은 해자를 못 건너므로 관우는 갈대밭 우회로로 성문을 노리세요.', '노식이 뒤에서 회복을 넣으면 유비가 두목의 반격을 버틸 수 있습니다.'],
      outcome: [
        ['쌍두목 격파', '장보와 장량이 쓰러지고 광종성의 성문이 열렸습니다.'],
        ['황건 본대 붕괴', '성 안에 의병의 깃발이 섭니다.'],
        ['스토리 모드 예고', '훗날 두 챕터는 하나의 이야기로 이어집니다.']
      ]
    }
  ];
  const DEFAULT_CHAPTER = 'ch2';
  const chapterById = id => CHAPTERS.find(c => c.id === id) || null;
  const stageIndex = c => CHAPTERS.findIndex(x => x.id === c.id);
  // 챕터의 전장에 올릴 유닛(정의 + 좌표).
  const buildUnits = (stage, snaps = null) => stage.units.map(([id, x, y]) => {
    const u = unitDef(id, snaps ? snaps[id] : null, stage);
    if (!u) throw new Error(`unknown unit: ${id}`);
    return snaps && snaps[id] ? u : { ...u, x, y };
  });
  const BOSS_LV = stage => stage.id === 'ch1' ? 6 : 7;
  const xpGain = (kind = 'hit') => kind === 'boss' ? BASE_EXP + BOSS_BONUS : kind === 'ko' ? BASE_EXP + KO_BONUS : BASE_EXP;
  const SAVE_KEY = 'oathbound_save_v8', PROG_KEY = 'oathbound_progress_v1', SETTINGS_KEY = 'oathbound_settings_v3';
  const safeRead = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key)); return v === null ? fallback : v; } catch { return fallback; } };
  const safeWrite = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
  let settings = { sound: false, tips: true, motion: true, ...safeRead(SETTINGS_KEY, {}) };
  // 진행 상황: 챕터별로 '이어할 세이브'와 '클리어 기록'을 따로 보관합니다.
  // 지금은 챕터를 각각 골라 플레이하고, 나중에는 이 진행 데이터로 하나의 스토리 모드 루트를 만듭니다.
  const freshProgress = () => ({ version: 1, current: null, chapters: {} });
  let progress = safeRead(PROG_KEY, null);
  if (!progress || progress.version !== 1) progress = freshProgress();
  progress.chapters ||= {};
  const chapterProgress = id => (progress.chapters[id] ||= { cleared: false, turns: null, save: null });
  // 이어할 세이브가 있는 가장 최근 챕터(없으면 기본 챕터)로 부팅합니다.
  const bootChapter = () => chapterById(progress.current)
    || CHAPTERS.filter(c => chapterProgress(c.id).save && validSave(c, chapterProgress(c.id).save)).pop()
    || CHAPTERS.filter(c => c.id === DEFAULT_CHAPTER)[0] || CHAPTERS[0];
  // 세이브 검증: 그 챕터의 유닛이 전부 있고, 걷거나 설 수 있는 칸에 있습니다.
  function validSave(stage, saved) {
    if (!saved || saved.version !== 8 || saved.chapter !== stage.id) return false;
    if (!Array.isArray(saved.units) || saved.units.length !== stage.units.length || saved.over) return false;
    return saved.units.every(u => Number.isFinite(u.hp) && u.hp >= 0
      && Number.isFinite(u.x) && Number.isFinite(u.y) && u.x >= 0 && u.x < MW && u.y >= 0 && u.y < MH
      && stage.units.some(([id]) => id === u.id));
  }
  const hashChapter = chapterById((location.hash || '').replace('#', ''));
  let STAGE = hashChapter || bootChapter();
  let MAP = STAGE.map;
  // 챕터마다 같은 글자라도 의미가 다를 수 있다(제1장의 'c'는 거병 본진, 제2장은 성 안 광장).
  const CHAPTER_TERRAIN = stage => ({
    ...TERRAIN,
    ...(stage.id === 'ch1' ? {
      c: { name: '거병 본진', icon: 'flag', move: 1, def: 1, evade: 10, desc: '황건 거병의 본진. 방어 +1, 회피 +10%. 천막과 깃발이 둘러싸고 있습니다.' }
    } : {})
  });
  let TERRAIN_AT = CHAPTER_TERRAIN(STAGE);
  const freshState = (restore = true) => {
    const record = chapterProgress(STAGE.id);
    const saved = restore && validSave(STAGE, record.save) ? record.save : null;
    const units = saved ? buildUnits(STAGE, Object.fromEntries(saved.units.map(u => [u.id, u]))) : buildUnits(STAGE);
    const firstAlly = STAGE.party.find(id => units.find(u => u.id === id && u.hp > 0)) || units[0].id;
    return {
      chapter: STAGE.id, units, turn: saved ? saved.turn || 1 : 1, phase: 'p', focused: firstAlly, selected: null,
      mode: 'idle', origin: null, reach: null, moveThreat: null, previewId: null, target: null, hover: null, path: [],
      grid: false, threat: false, threatFocus: null, zoom: 1, pan: { x: 0, y: 0 }, busy: false, over: false,
      logs: saved ? (saved.logs || []) : [{ turn: 1, msg: `${STAGE.location[0]} 아래에 당도했습니다. ${STAGE.brief}` }]
    };
  };
  let SAVED_AT_BOOT = validSave(STAGE, chapterProgress(STAGE.id).save);
  let S = freshState();
  // 챕터별 조회 헬퍼
  const PARTY_IDS = () => STAGE.party;
  const BOSS_IDS = () => STAGE.boss;
  const DEFEAT_IDS = () => STAGE.defeat;
  const chapterUnits = () => STAGE.units.map(([id]) => id);
  const canvas = $('tacticalOverlay'), ctx = canvas.getContext('2d'); ctx.scale(2, 2);
  const unitNodes = new Map(); let toastTimer, hintTimer, audioContext, panDrag = null, suppressClickUntil = 0;
  const alive = () => S.units.filter(u => u.hp > 0);
  const allies = () => alive().filter(u => u.team === 'p');
  const allyFighters = () => allies().filter(u => !u.npc);
  const npcAllies = () => alive().filter(u => u.team === 'p' && u.npc);
  const enemies = () => alive().filter(u => u.team === 'e');
  const getUnit = id => S.units.find(u => u.id === id);
  const selected = () => getUnit(S.selected);
  const focused = () => getUnit(S.focused) || getUnit(PARTY_IDS()[0]);
  const at = (x, y) => alive().find(u => u.x === x && u.y === y);
  const inBounds = (x, y) => x >= 0 && x < MW && y >= 0 && y < MH;
  const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const inRange = (u, n) => n >= u.range[0] && n <= u.range[1];
  const keyOf = (x, y) => `${x},${y}`;
  const delay = ms => new Promise(r => setTimeout(r, settings.motion ? ms : Math.min(ms, 30)));
  const fmtRange = u => u.range[0] === u.range[1] ? u.range[0] : `${u.range[0]}–${u.range[1]}`;
  // 카드/토큰 아트: pixel_units.py가 만든 PNG. 없으면 SVG 초상화로 대체합니다.
  const SPRITE_IDS = new Set(Object.values(PORTRAIT));
  const portrait = u => SPRITE_IDS.has(u.portrait) ? `assets/units/${u.portrait}.png` : `assets/portraits/${u.portrait}.svg`;
  const tokenArt = u => SPRITE_IDS.has(u.portrait) ? `assets/units/token_${u.portrait}.png` : `assets/portraits/${u.portrait}.svg`;
  const fallbackArt = u => `onerror="this.onerror=null;this.src='assets/portraits/${u.portrait}.svg'"`;
  const labelAt = (x, y) => `${String.fromCharCode(65 + x)} · ${String(y + 1).padStart(2, '0')}`;

  function saveGame() {
    if (S.phase !== 'p' || S.busy || S.over) return;
    const record = chapterProgress(STAGE.id);
    record.save = { version: 8, chapter: STAGE.id, units: S.units, turn: S.turn, logs: S.logs, over: false };
    progress.current = STAGE.id;
    safeWrite(SAVE_KEY, record.save);   // 최근 세이브를 단일 키로도 남겨 둡니다(디버깅·이관용).
    safeWrite(PROG_KEY, progress);
  }
  function clearSave(stageId = STAGE.id) {
    const record = chapterProgress(stageId);
    record.save = null;
    safeWrite(SAVE_KEY, null); safeWrite(PROG_KEY, progress);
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
  function terrainAt(x, y) { return TERRAIN_AT[MAP[y]?.[x]] || TERRAIN_AT['.']; }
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
    $('partyRoster').innerHTML = PARTY_IDS().map((id, index) => {
      const u = getUnit(id);
      return `<button class="party-card${S.focused === id ? ' active' : ''}${u.done ? ' acted' : ''}${u.hp <= 0 ? ' fallen' : ''}" data-ally="${id}" title="${u.name} 선택 (${index + 1})" aria-label="${u.name} 선택, ${u.shortRole}, HP ${u.hp}/${u.max}"><span class="party-card-number">0${index + 1}</span><span class="party-avatar"><img src="${tokenArt(u)}" ${fallbackArt(u)} alt=""></span><span class="party-card-copy"><span class="party-card-name">${u.name}${u.lord ? icon('crown') : ''}<em class="party-card-lv">Lv.${u.level}</em></span><span class="party-card-role">${u.hp <= 0 ? '전투불능' : u.done ? '행동 완료' : u.shortRole}</span><span class="party-mini-hp"><span class="mini-bar"><i style="width:${u.hp / u.max * 100}%"></i></span>${u.hp}<span style="opacity:.45">/${u.max}</span></span></span></button>`;
    }).join('');
    const ready = allyFighters().filter(u => !u.done).length;
    $('partyCount').innerHTML = `${allyFighters().length} <i>/ ${PARTY_IDS().length}</i>${npcAllies().length ? `<em class="party-support">+자동 지원 ${npcAllies().length}</em>` : ''}`;
    $('readyCount').textContent = `${ready}명 행동 가능`;
    $('turnHint').innerHTML = `<span class="ready-dot"></span>${S.phase === 'e' ? '적군이 움직이고 있습니다. 잠시 기다려 주세요.' : ready ? `아직 행동하지 않은 아군이 ${ready}명 있습니다.` : '모든 장수가 행동을 마쳤습니다.'}`;
  }
  function stat(a, d) {
    const terrain = terrainAt(d.x, d.y), armor = d.def + terrain.def;
    const damage = Math.max(0, a.atk - (a.magic ? Math.floor(armor / 2) : armor));
    let hit = Math.max(40, Math.min(100, 88 + (a.spd - d.spd) * 3 - terrain.evade));
    let crit = Math.max(0, Math.min(30, 4 + (a.spd - d.spd)));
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
    $('phaseKorean').innerHTML = `<i style="${S.phase === 'e' ? 'background:#cc9677' : ''}"></i>${S.phase === 'p' ? '아군 페이즈' : '적군 페이즈'}`;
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
    banner.querySelector('strong').textContent = enemy ? '적군의 차례' : `아군의 차례 · 턴 ${S.turn}`;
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
    if (e.guard && dist(e, near) > 5) return;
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
        S.focused = e.id; renderInspector(); log(`${e.name}, ${STAGE.id === 'ch1' ? '본진 앞에서 진을 지킵니다' : '성문 앞에서 방어 태세를 취합니다'}.`); await delay(240); return;
      }
      S.focused = e.id; renderInspector(); await walk(e, pathTo(reach, target[0], target[1]));
    }
  }
  async function endTurn() {
    if (S.busy || S.phase !== 'p' || S.over) return;
    if (S.origin && selected()) { selected().done = true; S.origin = null; }
    S.busy = true; S.phase = 'e'; S.mode = 'idle'; S.selected = null; S.target = null; S.reach = null; S.path = []; S.hover = null; S.threatFocus = null;
    log('적군의 페이즈가 시작됩니다.'); renderAll();
    if (window.innerWidth <= 760) $('mapStage').scrollIntoView({ behavior: 'smooth', block: 'center' });
    await showPhase(true);
    for (const e of enemies()) { await enemyAction(e); if (checkEnd()) { S.busy = false; renderTurn(); return; } await delay(180); }
    S.turn++; S.phase = 'p'; S.units.forEach(u => u.done = false); S.focused = (getUnit(PARTY_IDS()[0])?.hp > 0 ? PARTY_IDS()[0] : allyFighters()[0]?.id);
    log(`턴 ${S.turn}, 의병의 페이즈가 시작됩니다.`); renderAll(); await showPhase();
    if (npcAllies().length) notify('공손찬이 백마를 몰아 자동으로 돌격합니다.');
    await runNpcPhase();
    S.busy = false; renderAll(); saveGame();
  }
  function checkEnd() {
    if (S.over) return true;
    const won = BOSS_IDS().every(id => getUnit(id).hp <= 0), lost = DEFEAT_IDS().some(id => getUnit(id).hp <= 0);
    if (!won && !lost) return false;
    S.over = true; S.selected = null; S.mode = 'idle'; S.busy = false; S.origin = null;
    if (won) log(STAGE.winLog);
    else log(`${getUnit('liubei')?.name || '유비'}가 쓰러졌습니다. 의병을 다시 일으키세요.`);
    const record = chapterProgress(STAGE.id);
    record.save = null;
    if (won) { record.cleared = true; record.turns = Math.min(record.turns || Infinity, S.turn); }
    progress.current = STAGE.id;
    safeWrite(SAVE_KEY, null); safeWrite(PROG_KEY, progress); renderAll();
    const next = nextChapter();
    const resultCards = won ? STAGE.outcome.map(([h, p]) => `<div class="result-card"><h4>${h}</h4><p>${p}</p></div>`).join('') : '';
    showModal(won ? STAGE.winTitle : STAGE.loseTitle, `CHAPTER ${STAGE.no} · ${won ? 'VICTORY' : 'DEFEAT'}`,
      `<div class="result-intro"><div class="victory-emblem">${icon(won ? STAGE.winEmblem : 'shield')}</div><h3>${won ? STAGE.winHead : STAGE.loseHead}</h3><p>${won ? `${S.turn}턴 만에 ${STAGE.location[0]}을(를) 함락했습니다.` : '다시 출격해 형세를 뒤집으세요.'}</p></div>
      <div class="result-grid">${resultCards}</div>
      <div class="modal-actions">
        <button class="outline-button" data-modal-action="chapter-select">챕터 선택</button>
        ${won && next ? `<button class="outline-button" data-modal-action="chapter" data-chapter="${next.id}">${next.ko} 시작</button>` : ''}
        <button class="gold-button" data-modal-action="${won ? (next ? 'chapter' : 'chapter-select') : 'restart'}"${won && next ? ` data-chapter="${next.id}"` : ''}>${won ? (next ? `${next.ko}로` : '챕터 선택') : '다시 출격'}</button>
      </div>`);
    renderChapterSelect();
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
    if (name === 'chapter') { closeModal(); renderChapterSelect(); openChapterDialog(); return; }
    if (name === 'guide') {
      const rows = STAGE.guide.map(([ic, h, p2]) => `<div class="guide-card">${icon(ic)}<h3>${h}</h3><p>${p2}</p></div>`).join('');
      showModal(STAGE.title + ' · 전술', 'TACTICAL FIELD GUIDE', `<p class="modal-intro">${STAGE.brief}</p><div class="guide-grid">${rows}</div>${STAGE.tips.map(t => `<p class="modal-note">${t}</p>`).join('')}`);
    } else if (name === 'formation') {
      const support = S.units.filter(u => u.team === 'p' && u.npc);
      const autoLine = support.length ? `<b>${support.map(u => u.name).join('·')}(기병)은 자동 지원</b>으로 매 턴 가장 약한 적을 향해 돌격합니다.` : '이번 챕터는 자동 지원 없이 세 형제가 직접 싸웁니다.';
      showModal(`${STAGE.title} · 출격 편성`, `CHAPTER ${STAGE.no} · ${PARTY_IDS().length} COMMANDERS${support.length ? ' + AUTO SUPPORT' : ''}`, `<p class="modal-intro">${S.units.filter(u => u.team === 'p').map(u => `${u.name}(${u.shortRole})`).join(' · ')}. ${autoLine}</p><div class="modal-roster">${S.units.filter(u => u.team === 'p').map(u => codexCard(u, false, true)).join('')}</div>`);
    } else if (name === 'codex') {
      const heroes = S.units.filter(u => u.team === 'p');
      showModal(`${STAGE.title} · 장수 도감`, `HERO ARCHIVE · ${String(heroes.length).padStart(2, '0')} / ${String(heroes.length).padStart(2, '0')}`, `<p class="modal-intro">출격 장수 ${heroes.length}명의 카드를 눌러 자세히 살펴보세요.${heroes.some(u => u.npc) ? ' <b>공손찬은 자동 지원</b>입니다.' : ''}</p><div class="modal-roster">${heroes.map(u => codexCard(u)).join('')}</div>`);
    } else if (name === 'story') {
      showModal(`제${Number(STAGE.no)}장 · ${STAGE.title}`, `THE CHRONICLES · CHAPTER ${STAGE.no}`, `<div class="story-quote">${STAGE.storyQuote}</div><div class="story-section"><h3>${STAGE.storyTitle}</h3><p>${STAGE.story.map(([, p2]) => p2).join('</p><p>')}</p></div><p class="modal-note">두 챕터는 각각 따로 플레이할 수 있습니다. 훗날 스토리 모드에서 하나의 이야기로 이어집니다.</p>`);
    } else if (name === 'settings') {
      showModal('전장 설정', 'GAME SETTINGS', `<div class="setting-row"><div><h3>전투 효과음</h3><p>선택, 타격, 회복 시 작은 효과음을 재생합니다.</p></div><button class="toggle-switch" role="switch" data-setting="sound" aria-label="전투 효과음" aria-checked="${settings.sound}"></button></div><div class="setting-row"><div><h3>전술 힌트</h3><p>이동·공격 시 짧은 안내를 표시합니다.</p></div><button class="toggle-switch" role="switch" data-setting="tips" aria-label="전술 힌트" aria-checked="${settings.tips}"></button></div><div class="setting-row"><div><h3>장면 연출</h3><p>페이즈 전환과 이동 연출을 재생합니다.</p></div><button class="toggle-switch" role="switch" data-setting="motion" aria-label="장면 연출" aria-checked="${settings.motion}"></button></div>`);
    } else if (name === 'credits') {
      showModal('작은 타일, 커다란 이야기', 'ART & ASSET CREDITS', `<p class="modal-intro">요청하신 <a href="https://github.com/mizael107/2d-assets" target="_blank" rel="noopener noreferrer">mizael107/2d-assets</a> 저장소에서 실제 타일과 소품을 가져와 전장에 적용했습니다.</p><div class="credits-pack"><span>CHARACTER PIXEL ART (검병·기병·창병·궁병)</span><h3>OATHBOUND 유닛 도트 — 이 게임용 오리지널</h3><p>병종이 한눈에 보이도록 40×48 도트로 직접 그린 유닛입니다. 검+방패 검병, 말을 탄 기병, 긴 창병, 활 궁병, 지팡이 힐러, 왕관 두목.<br>6배 확대해 지도 토큰과 카드 일러스트로 사용합니다.</p></div><div class="credits-pack"><span>TREES · ROCKS · CAMPS</span><h3>Medieval RTS — Kenney</h3><p>수림의 침엽수와 바위, 갈대밭 수풀, 성 안 막사와 사령탑에 사용했습니다.<br>64×64 스프라이트를 잘라 전장에 조합했습니다.</p></div><div class="credits-pack"><span>MAPS · TILES</span><h3>절차 생성 전장 + Tiny Town</h3><p>잔디·흙길·해자·성벽은 <code>upgrade_assets.py</code>가 그리고, 성문과 성 안 판석은 Tiny Town 타일을 사용했습니다.</p></div><p class="modal-note">라이선스 전문은 <code>assets/CREDITS.md</code>에 있습니다.</p>`);
    } else if (name === 'log') {
      showModal(`${STAGE.location[0]}의 전투 기록`, `BATTLE JOURNAL · TURN ${String(S.turn).padStart(2,'0')}`, `<p class="modal-intro">가장 최근의 기록부터 표시합니다.</p>${S.logs.slice().reverse().map(l=>`<div class="log-entry"><span>TURN ${String(l.turn).padStart(2,'0')}</span><span>${l.msg}</span></div>`).join('')}`);
    }
  }
  function showCard(id) {
    const u = S.units.find(u => u.id === id) || unitDef(id); if (!u) return;
    showModal(u.name, `HERO CARD · ${u.en}`, `<div style="display:flex;align-items:center;gap:22px"><img src="${portrait(u)}" ${fallbackArt(u)} alt="${u.name}" style="width:43%;height:220px;object-fit:contain;background:radial-gradient(ellipse,#98a16619,transparent 70%)"><div><span class="eyebrow">ALLIED FORCE</span><h3 style="font-size:16px;margin-top:12px">${u.role}</h3><p style="margin-top:10px;line-height:1.7">${u.bio || ''}</p><p style="margin-top:10px">HP ${u.max} · 공격 ${u.atk} · 방어 ${u.def} · 속도 ${u.spd} · 이동 ${u.mv} · 사거리 ${fmtRange(u)}</p></div></div>`);
  }
  function restartConfirm() {
    if (S.busy) return notify('현재 행동이 끝난 뒤 재시작할 수 있습니다.');
    showModal(`다시, ${STAGE.title}`, 'RESTART CHAPTER', `<p>제${Number(STAGE.no)}장 ${STAGE.title}의 진행 상황을 초기화하고 처음부터 시작할까요? 다른 챕터의 진행은 그대로 남습니다.</p><div class="modal-actions"><button class="outline-button" data-modal-action="close">계속 플레이</button><button class="gold-button" data-modal-action="restart">처음부터 출격</button></div>`);
  }
  function restart() {
    if (S.busy) return;
    chapterProgress(STAGE.id).save = null;
    S = freshState(false); clearSave(STAGE.id);
    $('gridToggle').setAttribute('aria-pressed','false'); $('threatToggle').setAttribute('aria-pressed','false');
    $('lastLog').textContent = S.logs[0].msg; closeModal(); resetMap(); renderAll(); saveGame();
    notify(`제${Number(STAGE.no)}장 · ${STAGE.title}을(를) 다시 시작합니다.`);
  }
  // ---------------------------------------------------------------- 챕터 전환
  const nextChapter = () => CHAPTERS[stageIndex(STAGE) + 1] || null;
  function setChapter(id) {
    const stage = chapterById(id);
    if (!stage) return;
    STAGE = stage; MAP = stage.map; TERRAIN_AT = CHAPTER_TERRAIN(stage);
    history.replaceState(null, '', `#${stage.id}`);
    $('world').classList.toggle('stage-ch1', stage.id === 'ch1');
    document.body.dataset.chapter = stage.id;
    renderStage();
    S = freshState();
    SAVED_AT_BOOT = false;
    $('gridToggle').setAttribute('aria-pressed','false'); $('threatToggle').setAttribute('aria-pressed','false');
    $('lastLog').textContent = S.logs[0].msg;
    unitNodes.clear(); $('units').innerHTML = '';
    progress.current = stage.id; safeWrite(PROG_KEY, progress);
    resetMap(); renderAll(); inspectTerrain(...(stage.party.length ? [getUnit(stage.party[0]).x, getUnit(stage.party[0]).y] : [0, 0]));
    renderChapterSelect();
    const resumed = !!chapterProgress(stage.id).save;
    notify(resumed ? `저장된 제${Number(stage.no)}장 · ${stage.title}을(를) 이어서 진행합니다.` : `제${Number(stage.no)}장 · ${stage.title} 전장에 도착했습니다.`);
  }
  // 전장 DOM·헤더·미션 카드를 지금 챕터 데이터로 다시 채웁니다.
  function renderStage() {
    const g = GRADE[STAGE.grade] || GRADE.cold;
    document.title = `제${Number(STAGE.no)}장 · ${STAGE.title} | OATHBOUND`;
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.content = `서약의 궤적 — ${STAGE.ko}. ${STAGE.brief}`;
    document.documentElement.style.setProperty('--stage-accent', g.accent);
    const art = document.querySelector('.map-art');
    if (art) { art.src = STAGE.image; art.alt = `${STAGE.title} 전장 지도`; art.style.filter = g.tone; }
    // 지도 위 라벨
    for (const node of document.querySelectorAll('.map-frame [data-stage-label], .map-frame .map-label, .map-frame .plains-label, .map-frame .forest-label, .map-frame .kingdom-label, .map-frame .landing-label')) node.remove();
    const anchor = document.querySelector('.map-art');
    for (const lbl of STAGE.labels) {
      const div = document.createElement('div');
      div.className = lbl.icon ? `map-label ${lbl.cls} is-flag` : `map-label ${lbl.cls}`;
      div.dataset.stageLabel = '1';
      div.innerHTML = lbl.icon
        ? `${icon(lbl.icon)}<span>${lbl.ko}</span>`
        : `<span>${lbl.ko}</span><em>${lbl.en}</em>${lbl.cls === 'plains-label' ? '<i></i>' : ''}`;
      if (lbl.at) { div.style.left = `${lbl.at[0]}%`; div.style.top = `${lbl.at[1]}%`; if (lbl.icon) div.style.transform = 'translate(-50%,-50%)'; }
      anchor.after(div);
    }
    // 헤더
    $('chapterNumber').textContent = STAGE.no;
    $('chapterEyebrow').innerHTML = `${STAGE.en} <span>—</span> ${STAGE.ko}`;
    $('chapterTitle').textContent = STAGE.title;
    $('chapterIntro').textContent = STAGE.brief;
    $('headerChapter').textContent = `제${Number(STAGE.no)}장`;
    $('weatherLabel').innerHTML = `${icon('sun')} ${STAGE.weather} <i></i> ${STAGE.location[0]}`;
    // 지도 상단/하단
    $('mapLocation').innerHTML = `${icon('compass')}<strong>${STAGE.location[0]}</strong><span>/</span><span>${STAGE.location[1]}</span>`;
    $('mapSize').textContent = `${MW} × ${MH}`;
    // 지형 범례: 이 전장에 실제로 등장하는 지형만
    const used = new Set(STAGE.map.join('').split(''));
    const legendClass = { '.': 'plains', f: 'forest', w: 'moat', c: 'camp', g: 'gate', '#': 'woods' };
    $('terrainLegend').innerHTML = Object.keys(legendClass).filter(k => used.has(k))
      .map(k => `<span><i class="legend-${legendClass[k]}"></i>${TERRAIN_AT[k].name}</span>`).join('')
      + '<span><i class="legend-move"></i>이동</span><span><i class="legend-danger"></i>적 사거리</span>';
    // 작전 목표
    $('objectiveTitle').textContent = STAGE.bossName;
    $('objectiveNote').textContent = STAGE.goalNote.replace(/^승리:\s*/, '');
    $('defeatNote').textContent = STAGE.defeat.map(id => unitDef(id)?.name).filter(Boolean).join('·') + ' 전투불능';
    const note = document.querySelector('.primary-objective p');
    if (note) note.textContent = STAGE.bossLine;
  }

  // ---------------------------------------------------------------- 챕터 선택 화면
  function chapterCardHtml(stage, index) {
    const p = chapterProgress(stage.id);
    const hasSave = !!p.save && validSave(stage, p.save);
    const cleared = !!p.cleared;
    const status = hasSave ? `<span class="cs-status is-live">이어하기 · 턴 ${p.save.turn}</span>` : cleared ? `<span class="cs-status is-done">클리어${p.turns ? ` · ${p.turns}턴` : ''}</span>` : '<span class="cs-status">새 출격</span>';
    const actions = [
      hasSave ? `<button class="gold-button" data-chapter="${stage.id}" data-mode="continue">이어하기</button>` : '',
      `<button class="outline-button" data-chapter="${stage.id}" data-mode="new">${hasSave ? '처음부터' : '출격'}</button>`
    ].join('');
    return `<article class="chapter-slot${STAGE.id === stage.id ? ' is-active' : ''}">
      <div class="cs-art"><img src="${stage.image}" alt="" style="filter:${(GRADE[stage.grade] || GRADE.cold).tone}"></div>
      <div class="cs-body">
        <div class="cs-top"><span class="cs-no">CHAPTER ${stage.no}</span>${status}</div>
        <h3>${stage.title}</h3>
        <p class="cs-sub">${stage.ko} · ${stage.subtitle}</p>
        <p class="cs-brief">${stage.brief}</p>
        <ul class="cs-meta"><li>${icon('formation')} 출격 ${stage.units.filter(([id]) => unitDef(id).team === 'p').length}명</li><li>${icon('crown')} ${stage.bossName}</li><li>${icon('map')} ${MW} × ${MH}</li></ul>
        <div class="cs-actions">${actions}</div>
      </div>
    </article>`;
  }
  function renderChapterSelect() {
    const list = $('chapterList'); if (!list) return;
    list.innerHTML = CHAPTERS.map((stage, i) => chapterCardHtml(stage, i)).join('');
    const s = STAGE, p = chapterProgress(s.id);
    $('csNowNo').textContent = `CHAPTER ${s.no}`;
    $('csNowTitle').textContent = s.title;
    $('csNowStatus').textContent = (p.save && validSave(s, p.save)) ? `진행 중 · 턴 ${p.save.turn}` : p.cleared ? '클리어' : '대기 중';
    $('csNowBar').style.width = p.cleared ? '100%' : `${Math.min(92, Math.max(6, (p.save?.turn || 1) * 6))}%`;
  }
  function openChapterDialog() {
    renderChapterSelect();
    const dlg = $('chapterModal');
    if (dlg && !dlg.open) dlg.showModal();
  }
  function closeChapterDialog() { const dlg = $('chapterModal'); if (dlg?.open) dlg.close(); }
  function promptNewChapter(id) {
    const stage = chapterById(id); if (!stage) return;
    const p = chapterProgress(id);
    if (!p.save || !validSave(stage, p.save)) { setChapter(id); closeChapterDialog(); closeModal(); return; }
    showModal(`처음부터, ${stage.title}`, 'NEW SORTIE', `<p>제${Number(stage.no)}장 ${stage.title}에 저장된 진행이 있습니다. 처음부터 다시 출격하면 그 진행은 사라집니다.</p><div class="modal-actions"><button class="outline-button" data-modal-action="close">돌아가기</button><button class="outline-button" data-chapter="${id}" data-mode="continue">이어하기</button><button class="gold-button" data-chapter="${id}" data-mode="new">처음부터 출격</button></div>`);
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
  document.querySelectorAll('[data-panel]').forEach(button=>{
    if(button.dataset.panel==='battle')return;  // 전장 버튼: 챕터 선택 또는 현재 챕터 재시작
    button.addEventListener('click',()=>openPanel(button.dataset.panel));
  });
  const battleMode=()=>{ if(S.busy||S.over)return 'select'; const p=chapterProgress(STAGE.id); return (p.save&&validSave(STAGE,p.save))||p.cleared?'restart':'select'; };
  const battleNav=document.querySelector('[data-panel="battle"]');
  battleNav?.addEventListener('click',()=>{ if(battleMode()==='restart')restartConfirm(); else openChapterDialog(); });
  battleNav?.addEventListener('dblclick',()=>openChapterDialog());
  $('restartChapter')?.addEventListener('click',()=>restartConfirm());
  $('chapterDialogClose')?.addEventListener('click',closeChapterDialog);
  $('sideChapter')?.addEventListener('click',()=>openChapterDialog());
  $('breadcrumbChapter')?.addEventListener('click',()=>openChapterDialog());
  $('chapterInline')?.addEventListener('click',()=>openChapterDialog());
  $('chapterModal')?.addEventListener('click',event=>{ if(event.target===$('chapterModal'))closeChapterDialog(); });
  // 챕터 카드의 출격/이어하기 버튼은 다이얼로그 안에서 직접 처리한다.
  $('chapterList')?.addEventListener('click',event=>{
    const pick=event.target.closest('[data-chapter]'); if(!pick)return;
    event.preventDefault();
    const {chapter:id,mode}=pick.dataset;
    closeChapterDialog();
    if(mode==='new') promptNewChapter(id); else setChapter(id);
  });
  $('chapterLaunch')?.addEventListener('click',restart);
  $('closeModal').onclick=closeModal;
  $('appModal').addEventListener('click',event=>{if(event.target===$('appModal')){const r=$('appModal').getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeModal();}});
  $('modalBody').addEventListener('click',event=>{
    const actionNode=event.target.closest('[data-modal-action]');
    const action=actionNode?.dataset.modalAction;
    if(action==='close')closeModal();
    else if(action==='codex')openPanel('codex');
    else if(action==='restart-confirm')restartConfirm();
    else if(action==='restart')restart();
    else if(action==='chapter-select'){closeModal();openChapterDialog();}
    else if(action==='fresh'){
      const id=actionNode.dataset.chapter;
      if(id){ clearSave(id); setChapter(id); }
      closeModal();
    }
    else if(action==='chapter'){
      const id=actionNode.dataset.chapter;
      closeModal(); closeChapterDialog();
      if(id) setChapter(id);
    }
    const chapterPick=event.target.closest('[data-chapter]:not([data-modal-action])');
    if(chapterPick){
      const {chapter:id,mode}=chapterPick.dataset;
      closeChapterDialog(); closeModal();
      if(mode==='new') promptNewChapter(id); else setChapter(id);
    }
    const formation=event.target.closest('[data-formation]');if(formation){closeModal();selectUnit(formation.dataset.formation,true);if(window.innerWidth<=760)$('mapStage').scrollIntoView({behavior:'smooth',block:'center'});}
    const card=event.target.closest('[data-codex]');if(card)showCard(card.dataset.codex);
    const setting=event.target.closest('[data-setting]');if(setting){const key=setting.dataset.setting;settings[key]=!settings[key];setting.setAttribute('aria-checked',settings[key]);safeWrite(SETTINGS_KEY,settings);if(key==='sound')sound();}
  });
  document.addEventListener('keydown',event=>{
    if($('appModal').open||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName))return;
    if(event.key==='Escape'){event.preventDefault();cancelAction();return;}
    if(event.code==='Space'){event.preventDefault();endTurn();return;}
    if(event.key.toLowerCase()==='g'){toggleGrid();return;}
    if(event.key.toLowerCase()==='c'){openChapterDialog();return;}
    if(event.key.toLowerCase()==='v'){toggleThreat();return;}
    if(/^[1-9]$/.test(event.key)&&Number(event.key)<=PARTY_IDS().length){event.preventDefault();selectUnit(PARTY_IDS()[Number(event.key)-1],true);return;}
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
  renderAll();{const f=getUnit(PARTY_IDS()[0]);inspectTerrain(f.x,f.y);}applyTransform();renderStage();renderChapterSelect();
  if(SAVED_AT_BOOT)setTimeout(()=>notify(`저장된 제${Number(STAGE.no)}장 · ${STAGE.title}을(를) 이어서 진행합니다.`),800);
  const anySave = CHAPTERS.some(c => { const rec = chapterProgress(c.id); return rec.save && validSave(c, rec.save); });
  if(!anySave) setTimeout(()=>{ if(!$('appModal').open && !S.busy) openChapterDialog(); }, 700);
  // A small, read-only inspection surface for local, automated gameplay checks.
  window.Oathbound = {
    getState:()=>structuredClone({...S,reach:null}),
    terrain:()=>MAP.slice(),
    chapters:()=>CHAPTERS.map(c=>({id:c.id,no:c.no,title:c.title,en:c.en,ko:c.ko,boss:c.boss,party:c.party,units:c.units.map(([id])=>id)})),
    stageInfo:()=>({id:STAGE.id,no:STAGE.no,title:STAGE.title,party:[...STAGE.party],boss:[...STAGE.boss]}),
    progress:()=>structuredClone(progress),
    select:selectUnit,
    reachOf:id=>[...reachable(getUnit(id)).costs.keys()],
    grantExp:(id,kind)=>grantExp(getUnit(id),kind),
    switchChapter:id=>{ setChapter(id); return S.chapter; },
    openChapterSelect:()=>{ openChapterDialog(); return true; },
    newSortie:id=>{ clearSave(id); setChapter(id); return S.chapter; }
  };
})();
