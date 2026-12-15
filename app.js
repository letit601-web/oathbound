'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  // 지도 크기는 챕터마다 다르다(호뢰관은 28×18). 아래 MW·MH는 현재 챕터 기준으로 갱신된다.
  const DEFAULT_CW = 32;
  let MW = 18, MH = 10, CW = DEFAULT_CW, W = MW * CW, H = MH * CW;
  // 그래픽 분위기: 챕터마다 다른 색 그레이딩(따뜻한 아침 / 차가운 성 아래).
  const GRADE = {
    warm: { tone: 'saturate(1.06) brightness(1.01) sepia(.04)', vignette: null, accent: '#e8d190' },
    cold: { tone: 'saturate(.92) brightness(.97) hue-rotate(3deg)', vignette: null, accent: '#b9c6d4' },
    dusk: { tone: 'saturate(1.02) brightness(.95) sepia(.10) hue-rotate(-6deg)', vignette: null, accent: '#e0b985' }
  };
  // 공용 지형. 챕터별 지형(성벽 D, 성문 g, 광장 c, 해자 w)은 stage.terrain에 덧붙인다.
  const TERRAIN = {
    '.': { name: '평야', icon: 'grass', move: 1, def: 0, evade: 0, desc: '평지. 모든 장수가 이동력 1로 움직입니다.' },
    f: { name: '갈대밭', icon: 'tree', move: 2, def: 0, evade: 15, desc: '이동력 2를 쓰고 회피 +15%를 얻습니다. 갈대에 몸을 숨기고 성벽에 다가가세요.' },
    '#': { name: '수림', icon: 'tree', move: '불가', def: 0, evade: 0, desc: '빽빽한 수림은 어떤 장수도 통과할 수 없습니다.' },
    w: { name: '해자', icon: 'link', move: 3, def: -1, evade: 0, desc: '이동력 3 소모, 방어 -1. 기병은 해자를 건널 수 없습니다.' },
    D: { name: '성벽', icon: 'castle', move: '불가', def: 0, evade: 0, desc: '광종성의 성벽. 성문(g)으로만 성 안에 들어갈 수 있습니다.' },
    g: { name: '성문', icon: 'castle', move: 1, def: 1, evade: 0, desc: '광종성 서쪽 성문. 여기로 성 안에 들어갈 수 있습니다.' },
    c: { name: '성 안 광장', icon: 'flag', move: 1, def: 1, evade: 10, desc: '광종성 안 광장. 방어 +1, 회피 +10%. 사방에 황건의 깃발이 꽂혀 있습니다.' },
    // 호뢰관(제3장)
    H: { name: '관문 산벽', icon: 'castle', move: '불가', def: 0, evade: 0, desc: '호뢰관의 절벽과 성벽. 관문(p)으로만 통과할 수 있습니다.' },
    p: { name: '호뢰관문', icon: 'castle', move: 2, def: 1, evade: 0, desc: '호뢰관의 성문. 좁은 관문 하나로 관중으로 들어갑니다. 이동력 2, 방어 +1.' },
    b: { name: '관문 마당', icon: 'flag', move: 1, def: 1, evade: 5, desc: '동탁군이 진을 친 관문 마당. 방어 +1, 회피 +5%.' },
    M: { name: '산길', icon: 'tree', move: 2, def: 0, evade: 10, desc: '험준한 산길. 이동력 2, 회피 +10%. 기병도 이 길을 오를 수 있습니다.' },
    v: { name: '산봉우리', icon: 'tree', move: '불가', def: 0, evade: 0, desc: '깎아지른 봉우리. 어떤 장수도 넘을 수 없습니다.' },
    // 제1장 개울의 얕은 여울 — 보병도 기병도 건널 수 있지만 느리다.
    ':': { name: '여울', icon: 'link', move: 2, def: -1, evade: 0, desc: '무릎까지 차는 얕은 물. 이동력 2, 방어 -1. 개울을 건널 수 있는 몇 안 되는 곳입니다.' }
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
    gongsun:  ['공손찬', 'GONGSUN ZAN', '백마의 기병 · 자동', 'horse', 30, 14, 6, 10, 6, [1, 1], { npc: true, support: true, mounted: true, shortRole: '기병', level: 6, bio: '백마를 타고 황건을 몰아낸 유주 자사. 맹렬하지만 혼자만 빠르다.' }],
    // 황건적 본대 — 광종성
    jiao:   ['장각', 'ZHANG JIAO', '대현량사 · 황건적 우두머리', 'wand', 40, 11, 5, 7, 4, [1, 2], { team: 'e', magic: true, ai: 'zone', level: 8, shortRole: '대현량사' }],
    liang:  ['장량', 'ZHANG LIANG', '인공장군 · 광종성 수비장', 'crown', 46, 12, 4, 5, 0, [1, 2], { team: 'e', boss: true, ai: 'guard', level: 7, shortRole: '인공장군' }],
    bao:    ['장보', 'ZHANG BAO', '지공장군 · 광종성 수비장', 'crown', 44, 13, 4, 5, 0, [1, 1], { team: 'e', boss: true, ai: 'guard', level: 7, shortRole: '지공장군' }],
    bozai:  ['파재', 'BO CAI', '황건적 · 무리', 'shield', 26, 10, 4, 4, 3, [1, 1], { team: 'e', ai: 'charge', level: 5, shortRole: '황건적 무리' }],
    elite1: ['황건적 정예', 'ELITE', '황건적 · 정예부대', 'sword', 20, 11, 4, 5, 4, [1, 1], { team: 'e', ai: 'charge', level: 4, shortRole: '정예부대' }],
    elite2: ['황건적 궁병', 'ARCHER', '황건적 · 활잡이', 'bow', 18, 11, 3, 6, 4, [2, 2], { team: 'e', ai: 'zone', level: 4, shortRole: '궁병' }],
    elite3: ['황건적 정예', 'ELITE', '황건적 · 정예부대', 'sword', 20, 11, 4, 5, 4, [1, 1], { team: 'e', ai: 'zone', level: 4, shortRole: '정예부대' }],
    // 황건적 본대 — 탁군 평야(제1장)
    deng:      ['등무', 'DENG MAO', '황건적 · 거병대장', 'shield', 24, 9, 5, 4, 3, [1, 1], { team: 'e', ai: 'charge', level: 5, shortRole: '황건적 대장' }],
    zhengyuan: ['정원지', 'ZHENG YUANZHI', '황건적 · 좌장군', 'crown', 38, 10, 5, 5, 0, [1, 2], { team: 'e', boss: true, ai: 'guard', level: 6, shortRole: '거병 두목' }],
    bandit1:   ['황건적 보병', 'YELLOW TURBAN', '황건적 · 보병', 'sword', 18, 8, 3, 4, 4, [1, 1], { team: 'e', ai: 'zone', level: 2, shortRole: '보병' }],
    bandit2:   ['황건적 보병', 'YELLOW TURBAN', '황건적 · 보병', 'sword', 18, 8, 3, 4, 4, [1, 1], { team: 'e', ai: 'zone', level: 2, shortRole: '보병' }],
    bandit3:   ['황건적 보병', 'YELLOW TURBAN', '황건적 · 보병', 'sword', 18, 8, 3, 4, 4, [1, 1], { team: 'e', ai: 'zone', level: 2, shortRole: '보병' }],
    archer1:   ['황건적 궁병', 'YELLOW BOWMAN', '황건적 · 궁병', 'bow', 16, 7, 2, 5, 4, [2, 2], { team: 'e', ai: 'zone', level: 3, shortRole: '궁병' }],
    archer2:   ['황건적 궁병', 'YELLOW BOWMAN', '황건적 · 궁병', 'bow', 16, 7, 2, 5, 4, [2, 2], { team: 'e', ai: 'zone', level: 3, shortRole: '궁병' }],
    // 동맹군 — 호뢰관(제3장). 아군 페이즈에 자동으로 싸우는 지원 부대.
    yuanshao: ['원소', 'YUAN SHAO', '하내 명문 · 창병', 'spear', 34, 13, 6, 6, 4, [1, 1], { npc: true, support: true, level: 6, shortRole: '창병', bio: '명문 원씨의 장남. 관도에서 조조와 겨룰 인물이지만, 지금은 동탁을 함께 칩니다.' }],
    caocao:   ['조조', 'CAO CAO', '난세의 검병', 'sword', 33, 14, 6, 8, 5, [1, 1], { npc: true, support: true, level: 5, shortRole: '검병', bio: '탁군에서 의병을 일으킨 검병. 호뢰관에서 여포를 막아서는 결단을 내립니다.' }],
    sunjian:  ['손견', 'SUN JIAN', '호랑이의 기병', 'horse', 36, 14, 6, 8, 6, [1, 1], { npc: true, support: true, mounted: true, level: 6, shortRole: '기병', bio: '강동의 호랑이. 산길을 타고 관문 뒤편까지 파고듭니다.' }],
    yuanshu:  ['원술', 'YUAN SHU', '원씨의 궁병', 'bow', 26, 11, 4, 5, 4, [2, 2], { npc: true, support: true, level: 4, shortRole: '궁병', bio: '원씨 집안의 후계자. 뒤에서 활을 쏘는 것을 좋아합니다.' }],
    // 동탁군 — 호뢰관
    hudong:   ['동탁', 'DONG ZHUO', '서량의 폭군', 'crown', 64, 16, 8, 6, 3, [1, 1], { team: 'e', boss: true, ai: 'guard', level: 9, shortRole: '서량의 폭군', bio: '한실을 쥐락펴락하는 서량의 군벌. 관문 뒤에서 여포를 부립니다.' }],
    lvbu:     ['여포', 'LÜ BU', '무쌍의 장수 · 천하제일', 'sword', 74, 20, 9, 11, 6, [1, 1], { team: 'e', boss: true, elite: true, ai: 'charge', level: 12, shortRole: '천하무쌍', bio: '인중여포. 마중적토. 홀로 덤비는 장수는 반격 두 번에 쓰러집니다. 관우와 장비의 협공이 답입니다.' }],
    huaxiong: ['화웅', 'HUA XIONG', '관문의 선봉', 'shield', 40, 13, 6, 6, 4, [1, 1], { team: 'e', boss: true, guardFront: true, ai: 'guard', level: 6, shortRole: '관문 선봉', bio: '호뢰관 앞을 막아선 서량의 선봉장. 관문을 지키는 첫 번째 벽입니다.' }],
    lisu:     ['이유', 'LI SU', '동탁군 · 모사 검병', 'wand', 30, 11, 5, 7, 5, [1, 2], { team: 'e', magic: true, ai: 'zone', level: 6, shortRole: '모사' }],
    lijue:    ['이각', 'LI JUE', '동탁군 · 기병', 'horse', 32, 12, 5, 7, 6, [1, 1], { team: 'e', mounted: true, ai: 'charge', level: 6, shortRole: '기병' }],
    guosi:    ['곽사', 'GUO SI', '동탁군 · 기병', 'horse', 30, 11, 5, 7, 6, [1, 1], { team: 'e', mounted: true, ai: 'charge', level: 5, shortRole: '기병' }]
  };
  // 초상화(카드·토큰)는 같은 병종끼리 공유한다.
  const PORTRAIT = {
    liubei: 'liubei', guanyu: 'guanyu', zhangfei: 'zhangfei', luzhi: 'luzhi', gongsun: 'gongsun',
    jiao: 'jiao', liang: 'liang', bao: 'bao', bozai: 'bozai',
    elite1: 'elite', elite2: 'archer', elite3: 'elite',
    deng: 'elite', zhengyuan: 'liang', bandit1: 'elite', bandit2: 'elite', bandit3: 'elite', archer1: 'archer', archer2: 'archer',
    yuanshao: 'zhangfei', caocao: 'liubei', sunjian: 'gongsun', yuanshu: 'archer',
    hudong: 'liang', lvbu: 'guanyu', huaxiong: 'bao', lisu: 'jiao', lijue: 'guanyu', guosi: 'gongsun'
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
      max: Number.isFinite(snap.max) && snap.max >= base.max ? snap.max : base.max,
      hp: snap.hp === 0 ? 0 : Math.max(1, Math.min(Number.isFinite(snap.max) && snap.max >= base.max ? snap.max : base.max, Number.isFinite(snap.hp) ? snap.hp : base.max)),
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
    gongsun: { hp: 65, atk: 50, def: 40, spd: 55 },
    yuanshao: { hp: 55, atk: 40, def: 35, spd: 40 }, caocao: { hp: 60, atk: 50, def: 45, spd: 50 },
    sunjian: { hp: 65, atk: 50, def: 35, spd: 55 }, yuanshu: { hp: 40, atk: 30, def: 25, spd: 30 }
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
      // 제1장 — 파이어엠블렘식 재설계(v0.8)
      //   · 서쪽 갈대밭 진지에서 1칸 협로(수림)를 지나 남쪽 여울로 개울을 건넌다.
      //   · 북쪽에도 얕은 여울이 있어 두 갈래 길: 본진 정면 / 북동 군량 주머니.
      //   · 거병 본진은 동남쪽 마당('c') 3×2, 어귀는 바위 하나로 막혀 있다.
      map: [
        '##################',
        '#........w....ff.#',
        '#.f..ff...:...f.f#',
        '#..f..##fw...f...#',
        '#...f.##.w.f.....#',
        '#.....##fw..f....#',
        '#........:.......#',
        '#.f......:.f#ccc.#',
        '#.....##....fccc.#',
        '##################'
      ],
      labels: [
        { cls: 'plains-label', ko: '탁군 평야', en: 'Ta Kün Plain', at: [12, 34] },
        { cls: 'forest-label', ko: '갈대 협로', en: 'Reed Narrows', at: [39, 22] },
        { cls: 'kingdom-label', ko: '황건적 · 거병 본진', icon: 'flag', at: [70, 84] },
        { cls: 'landing-label', ko: '도원결의 · 의병 진지', icon: 'flag', at: [18, 90] }
      ],
      // 지도에 미리 심는 유닛: id는 DEFS 키, 좌표만 챕터가 정한다.
      units: [
        // 출격 3인 — 서쪽 갈대밭 진지
        ['liubei', 3, 8], ['guanyu', 4, 8], ['zhangfei', 2, 8],
        // 거병 본진: 두목 정원지 + 부하 등무
        ['zhengyuan', 15, 7], ['deng', 11, 8],
        // 협로를 지키는 보병 2 + 개울 건너 궁병 1
        ['bandit1', 7, 6], ['bandit2', 6, 6], ['archer1', 11, 6],
        // 북쪽 여울을 감시하는 보병 + 북동 군량 주머니를 지키는 궁병
        ['bandit3', 9, 2], ['archer2', 13, 1]
      ],
      // 사이드 목표: 주 경로(서→동)에서 벗어난 남서 수림 끝의 군량 상자.
      // 가져오면 전원이 경험치를 얻지만, 안 가져와도 승리에는 지장이 없다(파이어엠블렘식 사이드 목표).
      treasure: { x: 16, y: 1, name: '거병 본진의 군량', exp: 30, note: '북동 갈대 주머니 — 북쪽 여울을 건너 개울을 따라 올라가야 합니다(주 진군로 반대편)' },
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
        ['스토리 모드 예고', '훗날 챕터들은 하나의 이야기로 이어집니다.']
      ]
    }
    ,{
      id: 'ch3', no: '03', en: 'THE GATE OF HULAO', ko: '제3장 · 호뢰관 전투', title: '호뢰관', subtitle: '여포와의 대결 · 인중여포 마중적토',
      brief: '동탁이 호뢰관에 성을 쌓고 천하를 흔듭니다. 원소가 모은 동맹군과 함께 관문을 열어야 하지만, 그 앞에는 무쌍의 여포가 서 있습니다.',
      location: ['호뢰관', '동맹군 진지'], weather: '모래바람', grade: 'dusk', icon: 'castle', image: 'assets/plains-ch3.png',
      map: [
        '############################',
        '#vvvvvvvvvvvvvvvvvvvvvvvvvv#',
        '#vvvvvvvv..........H.vvvvvv#',
        '#vvvvvvvv..........H.vvvvvv#',
        '#..................H.....vv#',
        '#..................H.bbbbbb#',
        '#........MMMMM.....H.bbbbbb#',
        '#.............MM...H.bbbbbb#',
        '#............MM.MM.H.bbbbbb#',
        '#...f.f......MMMMMMp.bbbbbb#',
        '#..f.f..f....MMMMMMH.bbbbbb#',
        '#....f.f.MMMM......H.bbbbbb#',
        '#...f..............H.bbbbbb#',
        '#.....f............H.....vv#',
        '#vvvvvvvv..........H.vvvvvv#',
        '#vvvvvvvv..........H.vvvvvv#',
        '#vvvvvvvvvvvvvvvvvvvvvvvvvv#',
        '############################'
      ],
      labels: [
        { cls: 'plains-label', ko: '호뢰관', en: 'Hulao Gate', at: [36, 56] },
        { cls: 'forest-label', ko: '관서 갈대밭', en: 'Reed Flat', at: [7, 62] },
        { cls: 'kingdom-label', ko: '호뢰관 · 동탁군 본진', icon: 'flag', at: [79, 20] },
        { cls: 'landing-label', ko: '동맹군 진지', icon: 'flag', at: [14, 88] }
      ],
      units: [
        // 출격 3인
        ['liubei', 3, 9], ['guanyu', 4, 10], ['zhangfei', 5, 9],
        // 동맹군(자동)
        ['gongsun', 2, 12], ['yuanshao', 3, 9], ['caocao', 4, 7], ['sunjian', 6, 7], ['yuanshu', 5, 12],
        // 동탁군
        ['huaxiong', 21, 6], ['hudong', 24, 9], ['lvbu', 23, 7],
        ['lisu', 22, 11], ['lijue', 25, 10], ['guosi', 23, 11]
      ],
      party: ['liubei', 'guanyu', 'zhangfei'],
      bosses: ['huaxiong', 'hudong', 'lvbu'],
      midboss: 'huaxiong', boss: ['lvbu'], bossName: '여포 격파',
      bossLine: '화웅을 베어 관문을 열고, 마지막에 무쌍의 여포를 꺾습니다.',
      defeat: ['liubei'],
      winTitle: '호뢰관에 동맹의 깃발이 서다', winHead: '여포가 물러섰습니다.', winEmblem: 'crown',
      loseTitle: '관문은 열리지 않았다', loseHead: '유비가 쓰러졌습니다.', winLog: '여포를 몰아내고 호뢰관을 열었습니다.',
      goalNote: '승리: 화웅 → 동탁 → 여포 격파',
      storyQuote: '관문 하나를 열면,<br>천하의 형세가 뒤집힌다.',
      storyTitle: '호뢰관, 열여덟 제후의 관문',
      story: [
        ['동맹군, 호뢰관에 모이다', '동탁이 낙양에서 한실을 흔들자 원소가 열여덟 제후를 모읍니다. 조조·손견·원술·공손찬이 깃발을 세우고, 유비의 세 형제도 그 대열에 섭니다.'],
        ['관문 앞의 선봉장', '호뢰관 문을 지키는 것은 서량의 선봉장 화웅. 그 뒤에는 폭군 동탁, 그리고 인중여포가 버티고 있습니다.'],
        ['무쌍의 여포', '여포는 일반 두목과 차원이 다릅니다. 관우와 장비가 동시에 덤벼드는 합동 공격만이 그를 흔들 수 있습니다.']
      ],
      guide: [
        ['grass', '평야 · 진군로', '이동력 1. 동쪽 관문으로 진격하세요. 갈대밭에서 병력을 모으면 회피 +15%.'],
        ['tree', '갈대밭 · 엄폐', '이동력 2, 회피 +15%. 화웅의 반격을 피하기 좋습니다.'],
        ['link', '산길 · 좁은 길', '이동력 2, 회피 +10%. 관문으로 가는 길이 하나로 모입니다.'],
        ['castle', '호뢰관문 · 하나뿐인 입구', '이동력 2, 방어 +1. 관문을 지나는 순간 동탁군이 몰려듭니다.']
      ],
      tips: ['화웅을 먼저 베어 관문을 열면 동탁이 드러납니다.', '여포는 체력 96·공격 24. 관우·장비가 붙어서 협공하면 한 턴에 두 번씩 베어낼 수 있습니다.'],
      outcome: [
        ['화웅 격파', '관문을 지키던 선봉장이 쓰러집니다.'],
        ['여포 퇴각', '마중적토가 북쪽으로 달아나고 호뢰관 문이 열립니다.'],
        ['동맹의 균열', '동탁은 낙양으로 물러나지만, 제후들의 속내가 갈라지기 시작합니다.']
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
  const xpGain = (kind = 'hit') => typeof kind === 'number' ? kind : kind === 'boss' ? BASE_EXP + BOSS_BONUS : kind === 'ko' ? BASE_EXP + KO_BONUS : BASE_EXP;
  const SAVE_KEY = 'oathbound_save_v9', PROG_KEY = 'oathbound_progress_v1', SETTINGS_KEY = 'oathbound_settings_v3';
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
  const stageSize = stage => ({ w: Math.max(...stage.map.map(r => r.length)), h: stage.map.length });
  function validSave(stage, saved) {
    if (!saved || saved.version !== 9 || saved.chapter !== stage.id) return false;
    // v9: 전투 중 등장하는 유닛(증원)을 허용하려고 최소 개수만 확인합니다.
    if (!Array.isArray(saved.units) || saved.units.length < stage.units.length || saved.over) return false;
    return saved.units.every(u => Number.isFinite(u.hp) && u.hp >= 0
      && Number.isFinite(u.x) && Number.isFinite(u.y) && u.x >= 0 && u.x < stageSize(stage).w && u.y >= 0 && u.y < stage.map.length
      && stage.units.some(([id]) => id === u.id));
  }
  const hashChapter = chapterById((location.hash || '').replace('#', ''));
  let STAGE = hashChapter || bootChapter();
  let MAP = STAGE.map;
  // 챕터마다 같은 글자라도 의미가 다를 수 있다(제1장의 'c'는 거병 본진, 제2장은 성 안 광장).
  const CHAPTER_TERRAIN = stage => {
    const base = { '.': TERRAIN['.'], f: TERRAIN.f, '#': TERRAIN['#'], ':': TERRAIN[':'] };
    // 제1장의 'w'는 해자가 아니라 갈대 개울 — 같은 글자라도 챕터마다 의미가 다르다.
    if (stage.id === 'ch1') return { ...base, w: { name: '갈대 개울', icon: 'link', move: 3, def: -1, evade: 0, desc: '수심이 깊은 개울. 보병은 이동력 3을 써서 겨우 건널 수 있고, 기병은 건널 수 없습니다. 여울로 건너세요.' }, c: { name: '거병 본진', icon: 'flag', move: 1, def: 1, evade: 10, desc: '황건 거병의 본진. 방어 +1, 회피 +10%. 천막과 깃발이 둘러싸고 있습니다.' } };
    if (stage.id === 'ch3') return { ...base, w: TERRAIN.w, H: TERRAIN.H, p: TERRAIN.p, b: TERRAIN.b, M: TERRAIN.M, v: TERRAIN.v };
    return { ...base, w: TERRAIN.w, D: TERRAIN.D, g: TERRAIN.g, c: TERRAIN.c };
  };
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
      // 사이드 목표(보물): 'open' → 'taken'. 세이브 v9부터 같이 저장합니다.
      treasure: STAGE.treasure ? (saved?.treasure === 'taken' ? 'taken' : 'open') : null,
      logs: saved ? (saved.logs || []) : [{ turn: 1, msg: `${STAGE.location[0]} 아래에 당도했습니다. ${STAGE.brief}` }]
    };
  };
  let SAVED_AT_BOOT = !hashChapter && validSave(STAGE, chapterProgress(STAGE.id).save);
  let S = freshState();
  // 챕터별 조회 헬퍼
  const PARTY_IDS = () => STAGE.party;
  const BOSS_IDS = () => STAGE.boss;
  const DEFEAT_IDS = () => STAGE.defeat;
  const chapterUnits = () => STAGE.units.map(([id]) => id);
  // 좁은 카드용 짧은 병종 이름(정의의 shortRole이 길면 다듬는다).
  const SHORT_ROLE = { lvbu: '무쌍', hudong: '군주', huaxiong: '선봉', lisu: '모사', lijue: '기병', guosi: '기병' };
  const shortRoleOf = u => SHORT_ROLE[u.id] || u.shortRole || '';
  const canvas = $('tacticalOverlay'); let ctx = canvas.getContext('2d'); ctx.scale(2, 2);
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
  // 챕터 지도 크기(행/열)를 읽어 전역 크기 변수를 갱신한다.
  function applyStageSize(stage) {
    const sw = stageSize(stage).w;
    document.body.classList.toggle('stage-wide', sw > 18);
    document.body.classList.toggle('stage-xl', sw > 22);
    document.querySelector('.map-frame')?.classList.toggle('is-wide', stageSize(stage).w > 18);
    const { w, h } = stageSize(stage);
    MW = w; MH = h;
    CW = Math.max(20, Math.min(DEFAULT_CW, Math.round(1200 / w)));
    W = MW * CW; H = MH * CW;
    const canvas = $('tacticalOverlay');
    canvas.width = W * 2; canvas.height = H * 2;
    const c2 = canvas.getContext('2d'); c2.setTransform(1, 0, 0, 1, 0, 0); c2.scale(2, 2);
    ctx = c2;
    document.documentElement.style.setProperty('--cw', `${CW}px`);

  }
  // 마우스 좌표 → 칸 좌표 (캔버스 내부 좌표계 기준)
  const cellFromXY = (px, py) => [Math.floor(px / CW), Math.floor(py / CW)];
  const delay = ms => new Promise(r => setTimeout(r, settings.motion ? ms : Math.min(ms, 30)));
  const fmtRange = u => u.range[0] === u.range[1] ? u.range[0] : `${u.range[0]}–${u.range[1]}`;
  // 카드/토큰 아트: pixel_units.py가 만든 PNG. 없으면 SVG 초상화로 대체합니다.
  const SPRITE_IDS = new Set(Object.values(PORTRAIT));
  const portrait = u => SPRITE_IDS.has(u.portrait) ? `assets/units/${u.portrait}.png` : `assets/portraits/${u.portrait}.svg`;
  const tokenArt = u => SPRITE_IDS.has(u.portrait) ? `assets/units/token_${u.portrait}.png` : `assets/portraits/${u.portrait}.svg`;
  const fallbackArt = u => `onerror="this.onerror=null;this.src='assets/portraits/${u.portrait}.svg'"`;
  const labelAt = (x, y) => `${String.fromCharCode(65 + x)} · ${String(y + 1).padStart(2, '0')}`;

  function saveGame() {
    if (S.phase !== 'p' || S.busy || S.over || isAdmin()) return;
    const record = chapterProgress(STAGE.id);
    record.save = { version: 9, chapter: STAGE.id, units: S.units, turn: S.turn, logs: S.logs, treasure: S.treasure, over: false };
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
  const WALL_TILES = new Set(['D', 'H', 'v']);
  const isWall = (x, y) => WALL_TILES.has(MAP[y]?.[x]);
  const isClosedTile = (x, y) => { const t = MAP[y]?.[x]; return t === '#' || WALL_TILES.has(t); };
  function moveCost(u, x, y) {
    const t = MAP[y][x];
    if (t === '#' || WALL_TILES.has(t)) return Infinity;   // 수림·성벽·산벽은 통과 불가 (성문은 'g'·'p')
    if (t === 'w') return u.mounted ? Infinity : 3;   // 해자는 기병이 건널 수 없다
    if (t === ':') return 2;                          // 여울은 누구나 건널 수 있다
    if (t === 'f') return u.mounted ? 3 : 2;
    if (t === 'M') return u.mounted ? 2 : 3;          // 산길은 기병이 더 수월하다
    if (t === 'p') return 2;                           // 관문은 좁고 느리다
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
      node.className = `unit-token ${u.team === 'e' ? 'enemy' : u.npc ? 'ally ally-npc' : 'ally'}${u.elite ? ' elite' : ''}${S.selected === u.id ? ' selected' : ''}${u.done ? ' acted' : ''}${u.hp <= 0 ? ' dead' : ''}`;
      if (['attack', 'forecast'].includes(S.mode) && u.team === 'e' && selected() && inRange(selected(), dist(selected(), u))) node.classList.add('targetable');
      if (S.mode === 'heal' && u.team === 'p' && selected() && u.hp < u.max && dist(selected(), u) <= healRange(selected())) node.classList.add('healable');
      node.style.left = `${(u.x + .5) / MW * 100}%`; node.style.top = `${(u.y + .5) / MH * 100}%`;
      node.style.zIndex = String(u.y + (S.selected === u.id ? 30 : 1));
      node.querySelector('.token-hp>span').style.width = `${u.hp / u.max * 100}%`;
      const crown = node.querySelector('.boss-crown');
      if (crown) crown.hidden = !(u.boss || u.elite);
      node.setAttribute('aria-label', `${u.team === 'e' ? '적' : u.npc ? '아군 NPC' : '아군 장수'} ${u.name}, ${u.role}, HP ${u.hp}/${u.max}${u.done ? ', 행동 완료' : ''}`);
      node.setAttribute('title', `${u.name} · ${u.shortRole} | Lv.${String(u.team === 'e' ? (u.level || 1) : u.level).padStart(2, '0')} | HP ${u.hp}/${u.max}`);
      node.setAttribute('aria-pressed', S.selected === u.id ? 'true' : 'false');
      node.tabIndex = u.hp > 0 ? 0 : -1; node.hidden = u.hp <= 0;
    }
  }
  function renderRoster() {
    const supportIds = STAGE.units.map(([id]) => id).filter(id => { const u = getUnit(id); return u && u.team === 'p' && u.npc; });
    $('partyRoster').innerHTML = PARTY_IDS().map((id, index) => {
      const u = getUnit(id);
      return `<button class="party-card${S.focused === id ? ' active' : ''}${duoReady(u) ? ' can-duo' : ''}${u.done ? ' acted' : ''}${u.hp <= 0 ? ' fallen' : ''}" data-ally="${id}" title="${u.name} 선택 (${index + 1})" aria-label="${u.name} 선택, ${u.shortRole}, HP ${u.hp}/${u.max}"><span class="party-card-number">0${index + 1}</span><span class="party-avatar"><img src="${tokenArt(u)}" ${fallbackArt(u)} alt=""></span><span class="party-card-copy"><span class="party-card-name">${u.name}${u.lord ? icon('crown') : ''}<em class="party-card-lv">Lv.${u.level}</em></span><span class="party-card-role">${u.hp <= 0 ? '전투불능' : u.done ? '행동 완료' : shortRoleOf(u)}</span><span class="party-mini-hp"><span class="mini-bar"><i style="width:${u.hp / u.max * 100}%"></i></span>${u.hp}<span style="opacity:.45">/${u.max}</span></span></span></button>`;
    }).join('') + supportIds.map((id, index) => {
      const u = getUnit(id);
      return `<button class="party-card support-card${u.done ? ' acted' : ''}${u.hp <= 0 ? ' fallen' : ''}" data-ally="${id}" title="${u.name} · 동맹군 자동" aria-label="동맹군 ${u.name}, ${shortRoleOf(u)}, HP ${u.hp}/${u.max}"><span class="party-card-number">盟${index + 1}</span><span class="party-avatar"><img src="${tokenArt(u)}" ${fallbackArt(u)} alt=""></span><span class="party-card-copy"><span class="party-card-name">${u.name}<em class="party-card-lv">Lv.${u.level}</em></span><span class="party-card-role">${u.hp <= 0 ? '전투불능' : u.done ? '행동 완료' : shortRoleOf(u)}</span><span class="party-mini-hp"><span class="mini-bar" style="width:${Math.round(u.hp / u.max * 26)}px"></span><em>${u.hp} / ${u.max}</em></span></span></button>`;
    }).join('');
    const ready = allyFighters().filter(u => !u.done).length;
    $('partyCount').innerHTML = `${allyFighters().length} <i>/ ${PARTY_IDS().length}</i>${npcAllies().length ? `<em class="party-support">+자동 지원 ${npcAllies().length}</em>` : ''}`;
    $('readyCount').textContent = `${ready}명 행동 가능`;
    $('turnHint').innerHTML = `<span class="ready-dot"></span>${S.phase === 'e' ? '적군이 움직이고 있습니다. 잠시 기다려 주세요.' : ready ? `아직 행동하지 않은 아군이 ${ready}명 있습니다.` : '모든 장수가 행동을 마쳤습니다.'}`;
  }
  function stat(a, d) {
    const terrain = terrainAt(d.x, d.y), armor = d.def + terrain.def;
    // 여포 같은 무쌍 장수는 받는 피해가 2 줄어든다.
    let damage = Math.max(0, a.atk - (a.magic ? Math.floor(armor / 2) : armor));
    if (d.elite) damage = Math.max(0, damage - 2);
    if (a.elite) damage += 2;
    let hit = Math.max(40, Math.min(100, 88 + (a.spd - d.spd) * 3 - terrain.evade));
    let crit = Math.max(0, Math.min(30, 4 + (a.spd - d.spd)));
    return { damage, hit, crit };
  }
  function attackPlan(a, d) {
    const list = [[a, d]], n = dist(a, d);
    if (inRange(d, n)) list.push([d, a]);
    if (d.elite && inRange(d, n)) list.push([d, a]);   // 무쌍의 반격은 두 번
    if (a.spd >= d.spd + 4) list.push([a, d]);
    else if (d.spd >= a.spd + 4 && inRange(d, n)) list.push([d, a]);
    return list;
  }
  function simulate(a, d) {
    const ap = stat(a, d), dp = stat(d, a);
    let ha = a.hp, hd = d.hp, countA = 0, countD = 0;
    if (S.mode === 'joint' && duoReady(a)) {
      // 협공: 관우·장비가 각각 한 번씩, 반격은 한 번만.
      const mate = getUnit(duoPartner(a.id)), mp = stat(mate, d);
      for (const [attacker] of [[a, d], [mate, d]]) {
        if (ha <= 0 || hd <= 0) break;
        hd = Math.max(0, hd - (attacker.id === a.id ? ap : mp).damage); countA++;
      }
      if (hd > 0 && inRange(d, dist(d, mate))) { ha = Math.max(0, ha - dp.damage); countD++; }
      return { ap, dp, countA, countD, afterA: ha, afterD: hd, joint: true };
    }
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
    const attackMode = isActing && (S.mode === 'attack' || S.mode === 'joint');
    const healMode = isActing && S.mode === 'heal';
    // 몰입형 전투 HUD: 타게팅 중(공격·회복·협공·전투 예상)에는 상단 중앙 바로,
    // 그 외 선택·열람 시에는 우하단 컴팩트 카드로, 아무것도 선택하지 않았으면 숨긴다.
    const targeting = forecasting || attackMode || healMode;
    const show = !isAdmin() && !!(selected() || (S.mode !== 'idle' && S.mode !== 'admin') || u.team === 'e');
    panel.className = `unit-panel panel${forecasting ? ' has-forecast' : ''}${show ? (targeting ? ' is-targeting' : ' is-browse') : ' is-hidden'}`;
    const place = terrainAt(u.x, u.y);
    panel.innerHTML = `<div class="unit-card-art${u.team === 'e' ? ' enemy' : ''}"><div class="unit-card-copy"><div class="unit-affiliation">${icon(u.team === 'p' ? 'diamond' : 'sword')}${u.team === 'p' ? (u.support ? 'ALLIED SUPPORT' : 'SWORN BROTHERS') : (u.elite ? 'UNMATCHED WARRIOR' : u.boss ? 'DONG ZHOU' : 'DONG ZHUO ARMY')}</div><div class="unit-card-name"><h3>${u.name}</h3><span>${u.en}</span></div><div class="unit-role">${icon(u.roleIcon)}${u.role}</div><div class="unit-level">Lv.<b>${String(u.team === 'e' ? (u.level || 1) : u.level).padStart(2, '0')}</b></div></div><img src="${portrait(u)}" ${fallbackArt(u)} alt="${u.name}의 카드 일러스트"></div><div class="unit-health"><div class="unit-health-label"><span>${forecasting ? u.name + ' · ' : ''}HP <span style="opacity:.45;margin-left:4px">생명력</span></span><strong>${u.hp} <small>/ ${u.max}</small></strong></div><div class="health-bar"><span style="width:${u.hp / u.max * 100}%"></span></div>${u.team === 'p' ? `<div class="exp-row"><span class="exp-label">EXP</span><span class="exp-bar"><i style="width:${u.exp}%"></i></span><span class="exp-value">${u.exp}</span></div>` : ''}</div><div class="unit-stats"><div class="unit-stat"><span>${icon(u.magic ? 'wand' : 'sword')}${u.magic ? '마력' : '공격'}</span><b>${u.atk}</b></div><div class="unit-stat"><span>${icon('shield')}방어</span><b>${u.def}</b></div><div class="unit-stat"><span>${icon('feather')}속도</span><b>${u.spd}</b></div><div class="unit-stat"><span>${icon('move')}이동</span><b>${u.mv}</b></div></div>${forecasting ? forecastHtml(u, getUnit(S.target)) : ''}${forecasting ? `<div class="unit-actions"><button class="action-button primary" id="confirmAttack">${icon('sword')}공격 실행</button><button class="action-button" id="cancelAction">취소</button></div>` : attackMode || healMode ? `<div class="action-prompt">${healMode ? '회복할 아군을 선택하세요.' : '적에게 커서를 올려 예상 결과를 보고, 클릭해 공격하세요.'}</div><div class="unit-actions"><button class="action-button" id="cancelAction">${icon('undo')}돌아가기</button></div>` : `<div class="unit-state-line"><span>${icon(place.icon)}${place.name} ${place.def ? '· 방어 +' + place.def : ''}</span><span>${u.hp <= 0 ? '전투불능' : u.done ? '행동 완료' : u.team === 'e' ? '적군 · 사거리 ' + fmtRange(u) + aiTagHtml(u) : '사거리 ' + fmtRange(u) + (u.fly ? ' · 비행' : u.heal ? ` · 치유 ${u.heal} (${healRange(u)}칸)` : '')}</span></div>`}`;
    // 행동 메뉴(공격/스킬/아이템/대기)는 지도 위 캐릭터 옆 창(#actionMenu)에서 처리합니다.
    if ($('cancelAction')) $('cancelAction').onclick = cancelAction;
    if ($('confirmAttack')) $('confirmAttack').onclick = confirmAttack;
  }
  // 이동 후 행동 메뉴: 공격 / 스킬 / 아이템 / 대기. 사거리 안에 적이 없으면 공격·스킬은 회색(비활성) 처리하고, 치유사의 스킬(치유)만 예외로 항상 활성.
  // ---------------------------------------------------------------- 합동 공격
  // 관우와 장비가 인접해 있고(!done) 같은 적이 두 사람의 사거리 안에 있으면 협공을 쓸 수 있다.
  // 두 사람이 함께 달려들어 각자 한 번씩 베고, 반격은 한 번만 받는다(여포전의 핵심).
  const DUO_IDS = ['guanyu', 'zhangfei'];
  const duoPartner = id => DUO_IDS.find(x => x !== id);
  const duoReady = u => {
    if (STAGE.id !== 'ch3' || !DUO_IDS.includes(u.id) || u.npc || u.done) return false;
    const mate = getUnit(duoPartner(u.id));
    return !!(mate && mate.hp > 0 && !mate.done && dist(u, mate) === 1);
  };
  // 대상은 내 사거리 안, 동생은 한 걸음 달려들 수 있는 거리(사거리+1)면 협공 성립.
  const duoFoes = u => {
    if (!duoReady(u)) return [];
    const mate = getUnit(duoPartner(u.id));
    return targets(u).filter(d => dist(mate, d) <= mate.range[1] + 1);
  };
  const duoReadyAny = () => DUO_IDS.some(id => { const u = getUnit(id); return u && duoReady(u) && duoFoes(u).length > 0; });
  function enterJoint() {
    const u = selected(); if (!u || S.busy) return;
    if (!duoReady(u)) return notify('관우와 장비가 인접해 있어야 협공할 수 있습니다.');
    if (!duoFoes(u).length) return notify('관우·장비가 함께 덤빌 수 있는 적이 없습니다. 두 사람을 나란히 붙여 적에게 접근하세요.');
    S.mode = 'joint'; S.target = null; S.previewId = null; S.focused = u.id; S.threatFocus = null;
    notify('관우·장비가 함께 달려들 적을 고르세요. 반격은 한 번만 받습니다.');
    renderAll(); sound();
  }

  function actionMenuHtml(u) {
    const foes = targets(u).length > 0;
    const cell = (act, name, label, on, cls = '', tip = '') => `<button class="pop-item ${on ? 'is-on' : 'is-off'}${cls}" data-act="${act}" role="menuitem" aria-disabled="${on ? 'false' : 'true'}"${tip ? ` title="${tip}"` : ''}>${icon(name)}<span>${label}</span></button>`;
    const noFoe = '사거리 안에 적이 없습니다';
    const duo = duoFoes(u).length > 0;
    return `${cell('attack', 'sword', '공격', foes, foes ? ' primary' : '', foes ? '' : noFoe)}${cell('joint', 'link', '협공', duo, duo ? ' duo' : '', duo ? '관우·장비 합동 공격' : '관우와 장비가 인접해야 합니다')}${cell('skill', 'skill', '스킬', !!u.heal || foes, '', u.heal ? '치유 · 아군 회복' : foes ? '' : noFoe)}${cell('item', 'bag', '아이템', true)}${cell('wait', 'check', '대기', true)}<div class="pop-sep"></div><button class="pop-item cancel" data-act="cancel" role="menuitem" title="이동 취소 (우클릭 / Esc)">${icon('undo')}<span>이동 취소</span></button>`;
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

  // ---------------------------------------------------------------- 관리자 모드(배치)
  // A 키 또는 지도 위 '배치' 버튼으로 켭니다. 라이브 전장에서 아군·적군을 직접 옮겨 배치하고,
  // '이 배치로 전투 시작'을 누르면 지금 상태(턴·HP·레벨) 그대로 전투를 이어갑니다.
  const ADMIN_STORE = 'oathbound_admin_v1';
  let ADMIN = null;
  const isAdmin = () => !!ADMIN?.on;
  const adminSnap = () => S.units.map(u => ({ id: u.id, x: u.x, y: u.y, hp: u.hp }));
  const adminFind = id => getUnit(id);
  const adminUnit = () => (ADMIN ? adminFind(ADMIN.unit) : null);
  // 해자(2장)는 배치 불가, 제1장 개울/여울은 얕아서 유닛을 세울 수 있다.
  const adminBlocked = (x, y) => isClosedTile(x, y) || (MAP[y]?.[x] === 'w' && STAGE.id === 'ch2');
  // (x,y) 근처에서 비어 있고 놓을 수 있는 칸을 가까운 순서로.
  function nearbyOpen(x, y) {
    const out = [];
    for (let r = 1; r <= Math.max(MW, MH); r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny) || adminBlocked(nx, ny) || at(nx, ny)) continue;
      out.push([nx, ny]);
    }
    return out;
  }

  function openAdmin() {
    if (S.busy || S.over) return notify('지금은 관리자 모드를 열 수 없습니다.');
    ADMIN = { on: true, unit: S.selected || allyFighters()[0]?.id || getUnit(`${PARTY_IDS()[0]}`)?.id || S.units[0].id, snap: adminSnap(), pick: null };
    S.mode = 'admin'; S.selected = null; S.reach = null; S.path = []; S.target = null; S.hover = null; S.threatFocus = null;
    if (S.origin) S.origin = null;
    document.body.classList.add('admin-on');
    $('adminToggle').setAttribute('aria-pressed', 'true');
    renderAdminList(); renderAdminPanel(); renderAll(); drawDeployLayer(); renderDeployMenu();
    const panel = $('adminModal'); if (panel) { panel.hidden = false; panel.classList.remove('collapsed'); }
    document.querySelector('.battlefield-column')?.classList.add('admin-room');
    layoutWorld(); applyTransform();
  }
  function cancelAdmin() {
    if (!ADMIN) return;
    for (const snap of ADMIN.snap) { const u = getUnit(snap.id); if (!u) continue; u.x = snap.x; u.y = snap.y; u.hp = snap.hp; unitNodes.get(u.id)?.classList.remove('dead'); }
    closeAdmin();
  }
  function closeAdmin() {
    ADMIN = null; document.body.classList.remove('admin-on');
    $('adminToggle')?.setAttribute('aria-pressed', 'false');
    const panel = $('adminModal'); if (panel) panel.hidden = true;
    document.querySelector('.battlefield-column')?.classList.remove('admin-room');
    layoutWorld(); applyTransform();
    S.mode = 'idle'; S.selected = null; S.reach = null; S.path = []; S.hover = null; S.target = null;
    $('deployLayer').innerHTML = ''; $('actionMenu').hidden = true;
    renderAll();
  }
  function applyAdmin() {
    if (!ADMIN) return;
    // 격파 상태로 남은 유닛은 전투불능으로 유지합니다.
    for (const u of S.units) {
      const dead = u.hp <= 0 || unitNodes.get(u.id)?.classList.contains('dead');
      u.hp = dead ? 0 : Math.max(1, u.hp);
      if (u.hp <= 0) unitNodes.get(u.id)?.classList.add('dead');
    }
    safeWrite(ADMIN_STORE, { used: true });
    const count = S.units.length;
    closeAdmin();
    notify(`관리자 배치 적용 — ${count}명을 새 위치에 세웠습니다.`);
    saveGame();
  }
  // 직전에 옮긴 유닛을 원래 자리로 되돌린다.
  let adminUndo = null;
  function adminRevert() {
    if (!ADMIN || !adminUndo) return notify('되돌릴 배치가 없습니다.');
    const u = adminFind(adminUndo.id); if (u) { u.x = adminUndo.x; u.y = adminUndo.y; }
    adminUndo = null; renderAll(); drawDeployLayer(); renderAdminPanel(); notify('직전 배치를 되돌렸습니다.');
  }
  function adminSelectUnit(id) {
    if (!ADMIN) return;
    ADMIN.unit = id; ADMIN.pick = null;
    const u = adminFind(id);
    if (u) S.focused = id;
    renderAdminList(); renderAdminPanel(); renderAll(); drawDeployLayer(); renderDeployMenu();
  }
  // 지도에서 칸을 클릭했을 때: 유닛이 있으면 그 유닛을 선택/교환, 빈 칸이면 이동.
  function adminPlaceAt(x, y) {
    if (!ADMIN) return;
    const u = adminUnit(); if (!u) return;
    if (!inBounds(x, y)) return;
    if (adminBlocked(x, y)) return notify(`${terrainAt(x, y).name}에는 배치할 수 없습니다.`);
    const occupant = at(x, y);
    if (occupant && occupant.id !== u.id) {
      if (ADMIN.pick) {
        // 두 번째 클릭: 서로 자리를 맞바꿉니다.
        const first = adminFind(ADMIN.pick); ADMIN.pick = null;
        if (first) { const ox = first.x, oy = first.y; first.x = occupant.x; first.y = occupant.y; occupant.x = ox; occupant.y = oy; notify(`${first.name} ↔ ${occupant.name} 자리를 맞바꿨습니다.`); }
      } else { ADMIN.unit = occupant.id; S.focused = occupant.id; notify(`${occupant.name} 선택${occupant.team === 'e' ? ' (적군)' : ''}. 빈 칸을 눌러 옮기세요.`); }
      renderAdminList(); renderAdminPanel(); renderAll(); drawDeployLayer(); renderDeployMenu(); return;
    }
    if (occupant && occupant.id === u.id) { ADMIN.pick = u.id; renderDeployMenu(); return; }
    adminUndo = { id: u.id, x: u.x, y: u.y };
    u.x = x; u.y = y; S.origin = null;
    renderAll(); drawDeployLayer(); renderDeployMenu();
  }
  // 선택한 유닛에게 붙는 관리자 전용 메뉴(대기/공격/HP/격파)
  function renderDeployMenu() {
    // 관리자 모드에서는 지도 위 팝업 대신 오른쪽 배치 패널의 버튼을 씁니다.
    $('actionMenu').hidden = true;
    if (!ADMIN) return;
    const menu = $('actionMenu'), u = adminUnit();
    if (!u) return;
    menu.classList.add('admin-pop');
    const foe = u.team === 'p' ? enemies()[0] : allyFighters()[0] || allies()[0];
    return;
  }
  function adminStrike() {
    const u = adminUnit(); if (!u) return;
    const foes = u.team === 'p' ? enemies() : (allyFighters().length ? allyFighters() : allies());
    const target = foes.sort((a, b) => dist(u, a) - dist(u, b))[0];
    if (!target) return notify('공격할 상대가 없습니다.');
    if (dist(u, target) > 1) return notify(`${target.name}까지 거리가 ${dist(u, target)}칸입니다. 인접한 칸으로 옮긴 뒤 다시 시도하세요.`);
    const stats = stat(u, target);
    target.hp = Math.max(0, target.hp - stats.damage);
    floatEffect(target, String(stats.damage), '');
    if (target.hp <= 0) unitNodes.get(target.id)?.classList.add('dead'); else unitNodes.get(target.id)?.classList.remove('dead');
    notify(`${u.name} → ${target.name} ${stats.damage} 피해${target.hp <= 0 ? ' · 격파!' : ''}.`);
    renderAll(); drawDeployLayer(); renderAdminPanel();
    if (checkEnd()) closeAdmin();
  }
  function renderAdminList() {
    if (!ADMIN) return;
    const rows = (list, team) => list.map(u => {
      const dead = u.hp <= 0;
      return `<button type="button" class="admin-row${ADMIN.unit === u.id ? ' active' : ''}${dead ? ' dead' : ''}" data-admin-unit="${u.id}">
        <img src="${tokenArt(u)}" ${fallbackArt(u)} alt="">
        <span class="admin-row-copy"><span class="admin-row-name">${u.name}${u.npc ? '<em>동맹</em>' : u.boss ? '<em class="boss">두목</em>' : ''}</span>
        <span class="admin-row-sub">Lv.${u.level} · ${u.hp}/${u.max}${dead ? ' · 격파' : ''}</span></span>
        <span class="admin-row-pos">${String.fromCharCode(65 + u.x)}${String(u.y + 1).padStart(2, '0')}</span></button>`;
    }).join('');
    const alliesList = S.units.filter(u => u.team === 'p' && !u.npc), supports = S.units.filter(u => u.team === 'p' && u.npc), foes = S.units.filter(u => u.team === 'e');
    $('adminAllies').innerHTML = rows(alliesList, 'p') + (supports.length ? `<div class="admin-group-label">동맹군 · 자동</div>${rows(supports, 'p')}` : '');
    $('adminEnemies').innerHTML = rows(foes, 'e');
    $('adminAllyCount').textContent = `${alliesList.length + supports.length}명`;
    $('adminEnemyCount').textContent = `${foes.length}명`;
    for (const btn of document.querySelectorAll('[data-admin-unit]')) btn.onclick = () => adminSelectUnit(btn.dataset.adminUnit);
  }
  function renderAdminPanel() {
    const u = adminUnit(), name = $('adminSelName'), grid = $('adminStats');
    if (!name || !grid) return;
    if (!u) { name.textContent = '—'; grid.innerHTML = ''; return; }
    name.textContent = `${u.name} · ${u.en}`;
    const t = terrainAt(u.x, u.y);
    grid.innerHTML = `
      <span>HP <i>${u.hp} / ${u.max}</i></span><span>공격 <i>${u.atk}</i></span><span>방어 <i>${u.def}</i></span>
      <span>속도 <i>${u.spd}</i></span><span>이동 <i>${u.mv}</i></span><span>사거리 <i>${u.range[0]}–${u.range[1]}</i></span>
      <span>위치 <i>${String.fromCharCode(65 + u.x)} · ${String(u.y + 1).padStart(2, '0')}</i></span><span>지형 <i>${t.name}</i></span>`;
  }
  function drawDeployLayer() {
    const pick = ADMIN?.unit || null;
    for (const [id, node] of unitNodes) node.classList.toggle('admin-selected', !!pick && id === pick);
    document.body.classList.toggle('admin-on', isAdmin());
  }

  function renderActionMenu() {
    if (isAdmin()) { renderDeployMenu(); return; }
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
    if (a && (S.mode === 'attack' || S.mode === 'joint') && !S.busy) {
      const t = at(x, y);
      if (t && t.team === 'e' && (S.mode === 'attack' ? inRange(a, dist(a, t)) : duoFoes(a).includes(t))) id = t.id;
    }
    if (id !== S.previewId) { S.previewId = id; renderPreview(); drawOverlay(); }
  }
  function renderPreview() {
    const card = $('forecastPop'), a = selected(), d = S.previewId ? getUnit(S.previewId) : null;
    for (const node of unitNodes.values()) { const loss = node.querySelector('.token-hp>i'); if (loss) loss.style.width = '0'; }
    if (!a || !d || d.hp <= 0 || !['attack', 'joint'].includes(S.mode) || !inRange(a, dist(a, d))) { S.previewId = null; card.hidden = true; return; }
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
  // 호뢰관: 화웅 → 동탁 → 여포 순으로 목표가 갱신된다.
  // 미션 패널의 '사이드 목표' 줄. 보물이 있는 챕터에서만 나타나고, 획득하면 ✓로 바뀝니다.
  function renderSideObjective() {
    const box = document.querySelector('.mission-condition');
    if (!box) return;
    let row = box.querySelector('.side-objective');
    if (!STAGE.treasure) { row?.remove(); return; }
    if (!row) {
      row = document.createElement('span'); row.className = 'side-objective';
      box.append(row);
    }
    const t = STAGE.treasure, taken = S.treasure === 'taken';
    row.innerHTML = `<i class="condition-dot ${taken ? 'done' : 'blue'}"></i>사이드<span>${taken ? `✓ ${t.name}` : `${t.name} · +${t.exp} EXP`}</span>`;
    row.title = t.note || '';
    row.classList.toggle('is-done', taken);
  }
  // 적 정보 패널에 AI 성격을 한 줄로 알려 줍니다(플레이어가 적 행동을 학습할 수 있게).
  function aiTagHtml(u) {
    if (!u || u.team !== 'e') return '';
    const tag = AI_TAG(u);
    return `<em class="ai-tag ai-${tag}" title="${AI_NOTE[tag]}">${icon(tag === 'charge' ? 'sword' : tag === 'guard' ? 'shield' : 'eye')}AI ${AI_LABEL[tag]}</em>`;
  }
  function renderObjective() {
    const title = $('objectiveTitle'), note = $('objectiveNote');
    if (!title || !note) return;
    if (STAGE.id !== 'ch3') {
      title.textContent = STAGE.bossName;
      note.textContent = STAGE.goalNote ? STAGE.goalNote.replace(/^승리: /, '') : STAGE.bossName;
      return;
    }
    const down = id => (getUnit(id)?.hp ?? 0) <= 0;
    const steps = [['huaxiong', '화웅 격파'], ['hudong', '동탁 격파'], ['lvbu', '여포 격파']];
    const next = steps.find(([id]) => !down(id));
    title.textContent = next ? next[1] : '호뢰관 함락';
    note.textContent = steps.map(([id, n]) => down(id) ? `✓ ${n}` : n).join(' → ');
    title.closest('.primary-objective')?.classList.toggle('gate-open', down('huaxiong'));
  }
  function renderTurn() {
    $('turnNumber').textContent = String(S.turn).padStart(2, '0');
    $('phaseEnglish').textContent = S.phase === 'p' ? 'PLAYER PHASE' : 'ENEMY PHASE';
    $('phaseKorean').innerHTML = `<i style="${S.phase === 'e' ? 'background:#cc9677' : ''}"></i>${S.phase === 'p' ? '아군 페이즈' : '적군 페이즈'}`;
    $('endTurn').disabled = S.phase === 'e' || S.busy || S.over;
  }
  function renderAll() { renderUnits(); renderRoster(); renderInspector(); renderTurn(); drawOverlay(); renderActionMenu(); renderPreview(); renderSideObjective(); }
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
  // ---------------------------------------------------------------- 사이드 목표 · 보물
  // 주 경로에서 벗어난 곳에 놓인 상자. 밟으면 전원이 경험치를 받고, 놓쳐도 승리에는 지장이 없다.
  function treasureLeft() { return !!(STAGE.treasure && S.treasure === 'open'); }
  function claimTreasure(u) {
    const t = STAGE.treasure; if (!t || !treasureLeft() || !u || u.team !== 'p') return false;
    S.treasure = 'taken';
    floatEffect(u, `군량 +${t.exp} EXP`, 'treasure');
    sound('exp'); log(`${u.name}, ${t.name} 확보! 전원에게 경험치 +${t.exp}.`);
    for (const ally of allyFighters()) if (ally.hp > 0) awardExp(ally, t.exp);
    notify(`${t.name} 확보 — 출전 장수 전원 경험치 +${t.exp}.`);
    renderAll(); saveGame();
    return true;
  }
  // 보물 상자를 지도에 그린다(칸 좌표 → 캔버스). 획득하면 사라진다.
  function drawTreasure() {
    const t = STAGE.treasure; if (!t || S.treasure !== 'open') return;
    const cx = (t.x + .5) * CW, cy = (t.y + .5) * CW, r = CW * .3;
    ctx.save();
    ctx.fillStyle = '#5a3a1e'; ctx.strokeStyle = '#e9d08a'; ctx.lineWidth = .9;
    ctx.beginPath(); ctx.roundRect(cx - r, cy - r * .78, r * 2, r * 1.56, 1.6); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#d8b96a'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(cx - r, cy - r * .22); ctx.lineTo(cx + r, cy - r * .22); ctx.stroke();
    ctx.fillStyle = '#f5e3ae'; ctx.beginPath(); ctx.arc(cx, cy + r * .28, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawOverlay() {
    ctx.clearRect(0, 0, W, H);
    if (isAdmin()) {   // 배치 모드: 격자·호버만
      if (S.grid) { ctx.strokeStyle = '#e5e3bb28'; ctx.lineWidth = .4; for (let x = 0; x <= MW; x++) { ctx.beginPath(); ctx.moveTo(x * CW, 0); ctx.lineTo(x * CW, H); ctx.stroke(); } for (let y = 0; y <= MH; y++) { ctx.beginPath(); ctx.moveTo(0, y * CW); ctx.lineTo(W, y * CW); ctx.stroke(); } }
      if (S.hover) { const [hx, hy] = S.hover; drawCell(hx, hy, '#ffe9bd22', '#ffe9bdaa', .8); }
      drawTreasure();
      return;
    }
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
    if (u && ['attack', 'forecast', 'heal', 'joint'].includes(S.mode)) {
      for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
        const n = Math.abs(x - u.x) + Math.abs(y - u.y);
        const mate = S.mode === 'joint' ? getUnit(duoPartner(u.id)) : null;
        const inJoint = mate && inRange(u, n) && inRange(mate, Math.abs(x - mate.x) + Math.abs(y - mate.y));
        if ((S.mode === 'heal' ? n <= healRange(u) : S.mode === 'joint' ? inJoint : inRange(u, n)) && !isClosedTile(x, y) && MAP[y][x] !== 'f') drawCell(x, y, S.mode === 'heal' ? '#96c88d30' : S.mode === 'joint' ? '#c8a03a44' : '#b5553635', S.mode === 'heal' ? '#d1e3b966' : '#ffd4a86b');
      }
    }
    if (S.path.length > 1 && S.mode === 'move') {
      ctx.beginPath(); S.path.forEach(([x, y], i) => i ? ctx.lineTo((x + .5) * CW, (y + .5) * CW) : ctx.moveTo((x + .5) * CW, (y + .5) * CW));
      ctx.setLineDash([3, 3]); ctx.lineWidth = 1.2; ctx.strokeStyle = '#f6e4a8d9'; ctx.lineCap = 'round'; ctx.stroke(); ctx.setLineDash([]);
      const [x, y] = S.path[S.path.length - 1]; ctx.beginPath(); ctx.arc((x + .5) * CW, (y + .5) * CW, 3, 0, Math.PI * 2); ctx.fillStyle = '#ead29b'; ctx.fill();
    }
    const focusT = S.mode === 'forecast' ? getUnit(S.target) : ['attack', 'joint'].includes(S.mode) ? getUnit(S.previewId) : null;
    if (focusT && focusT.hp > 0) drawCell(focusT.x, focusT.y, '#e2504024', '#ffb08ae6', 1);
    if (S.hover && !S.busy) { const [x, y] = S.hover; drawCell(x, y, '#fff7cd06', '#fff2c999', .6); }
    drawTreasure();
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
    if (isAdmin()) { adminSelectUnit(id); return; }
    const u = getUnit(id); if (!u || S.busy) return;
    // 동맹군: 이동은 직접 지시할 수 있고, 공격은 아군 페이즈가 끝날 때 자동으로 한다.
    if (u.npc) {
      if (S.phase !== 'p') { notify('적군 페이즈가 끝날 때까지 기다려 주세요.'); return; }
      if (u.hp <= 0 || u.done || S.over) { S.focused = id; notify(`${u.name}은(는) 이미 이번 턴의 지원을 마쳤습니다.`); renderInspector(); return; }
      if (S.origin) undoMovement();
      S.focused = id; S.selected = id; S.target = null; S.path = []; S.threatFocus = null;
      S.mode = 'move'; S.reach = reachable(u); S.hover = [u.x, u.y];
      S.moveThreat = new Set(); for (const e of enemies()) for (const key of threatCells(e)) S.moveThreat.add(key);
      renderAll(); inspectTerrain(u.x, u.y); sound();
      if (announce) notify(`${u.name} · 동맹군은 이동만 지시할 수 있습니다. 공격은 자동으로 합니다.`);
      return;
    }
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
    if (!settings.motion) { const last = path[path.length - 1]; if (last) { u.x = last[0]; u.y = last[1]; renderUnits(); } return; }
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
    // 사이드 목표: 보물 칸에 발을 들이면 즉시 확보합니다(이동 취소 시 되돌릴 수 없음).
    if (STAGE.treasure && STAGE.treasure.x === x && STAGE.treasure.y === y && treasureLeft()) { claimTreasure(u); return; }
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
    if (isAdmin() || S.busy || S.phase !== 'p' || S.over) return;
    if (['forecast', 'attack', 'heal', 'joint'].includes(S.mode)) { S.mode = 'action'; S.target = null; S.focused = S.selected; renderAll(); return; }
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
    if (d.hp <= 0) {
      unitNodes.get(d.id)?.classList.add('dead'); log(`${d.name} 전투불능.`); await delay(320);
      if (STAGE.midboss && d.id === STAGE.midboss) {
        notify('관문의 선봉장이 쓰러졌습니다. 동탁군 본진이 열립니다!');
        log('호뢰관문이 열렸습니다. 동탁과 여포가 모습을 드러냅니다.');
        await delay(500);
      }
    }
    renderUnits(); renderRoster();
  }
  async function battle(a, d) {
    for (const [attacker, defender] of attackPlan(a, d)) {
      if (attacker.hp <= 0 || defender.hp <= 0) break;
      await hit(attacker, defender);
    }
  }
  // 협공: 두 사람이 동시에 달려들어 한 번씩 베고, 반격은 한 번만.
  async function jointBattle(a, d) {
    const mate = getUnit(duoPartner(a.id));
    const banner = document.createElement('div');
    banner.className = 'joint-banner';
    banner.innerHTML = `<strong>관우 · 장비 협공</strong><span>삼형제의 합동 공격</span>`;
    $('mapEffects').append(banner); setTimeout(() => banner.remove(), 1400);
    for (const lunge of [a, mate]) {
      const node = unitNodes.get(lunge.id);
      const side = lunge.x < d.x ? -1 : 1;
      node?.animate([{ transform: `translate(-50%,-50%) translateX(0)` },
                     { transform: `translate(-50%,-50%) translateX(${side * -14}px) scale(1.08)` },
                     { transform: `translate(-50%,-50%)` }], { duration: settings.motion ? 260 : 1 });
    }
    log('관우와 장비가 호흡을 맞춰 협공합니다!');
    await delay(260);
    for (const [attacker, defender] of [[a, d], [mate, d]]) {
      if (attacker.hp <= 0 || defender.hp <= 0) break;
      await hit(attacker, defender);
      attacker.done = true;
    }
    // 반격은 한 번만(무쌍의 반격이라도 협공에서는 한 번).
    if (d.hp > 0 && (inRange(d, dist(d, a)) || inRange(d, dist(d, mate)))) {
      const target = inRange(d, dist(d, a)) ? a : mate;
      await hit(d, target);
    }
    for (const id of [a.id, mate.id]) { const u = getUnit(id); if (u.hp > 0) u.done = true; }
    for (const id of [a.id, mate.id]) { const u = getUnit(id); if (u.team === 'p' && u.hp > 0) await grantExp(u, d.hp <= 0 ? (d.boss ? 'boss' : 'ko') : 'hit'); }
  }
  async function confirmAttack() {
    const a = selected(), d = getUnit(S.target);
    const joint = S.mode === 'joint' && a && duoReady(a) && duoFoes(a).includes(d);
    if (!a || !d || d.hp <= 0 || S.busy || !inRange(a, dist(a, d)) || (S.mode === 'joint' && !joint)) return;
    S.busy = true; S.mode = 'idle'; S.target = null; S.origin = null; S.hover = null; renderAll();
    if (joint) await jointBattle(a, d); else await battle(a, d);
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
      // 공격할 수 없어도 전진한다. 목표는 '아직 살아 있는 관문 선봉(화웅)'이나 가장 가까운 적.
      const front = getUnit(STAGE.midboss);
      const near = (front && front.hp > 0 ? front : enemies().sort((a, b) => dist(u, a) - dist(u, b))[0]);
      if (!near) return;
      let target = [u.x, u.y], min = dist(u, near);
      for (const [x, y] of options) { const n = Math.abs(x - near.x) + Math.abs(y - near.y); if (n < min) { min = n; target = [x, y]; } }
      if (target[0] === u.x && target[1] === u.y) return;
      S.focused = u.id; renderInspector(); await walk(u, pathTo(reach, target[0], target[1]));
    }
  }
  // 동맹군 자동 행동: 힐러형은 치유, 그 외는 사거리 안의 적을 노린다.
  async function runNpcPhase() {
    if (!npcAllies().length) return;
    if (npcAllies().length) notify(`${npcAllies().length}명의 동맹군이 함께 움직입니다.`);
    for (const u of npcAllies()) {
      if (S.over) return;
      await npcAction(u);
      renderUnits(); renderRoster(); renderTurn(); drawOverlay(); await delay(150);
    }
  }
  // ---------------------------------------------------------------- 적 AI 성격
  // 같은 '적'이라도 성격이 다르면 플레이어가 배울 거리가 생깁니다(파이어엠블렘식 AI 태그).
  //   charge : 돌격 — 아군을 보는 즉시 달려든다.
  //   zone   : 경계 — 아군이 자기 위협 범위를 밟기 전까지 진형을 지킨다(기본값).
  //   guard  : 수비 — 자리를 뜨지 않는다. 다가온 상대만 제자리에서 맞는다.
  const AI_TAG = u => u.ai || (u.boss ? 'guard' : 'zone');
  const AI_LABEL = { charge: '돌격', zone: '경계', guard: '수비' };
  const AI_NOTE = {
    charge: '아군을 보면 곧장 달려듭니다.',
    zone: '위협 범위에 들어오기 전까지 진형을 지킵니다.',
    guard: '자리를 뜨지 않고 다가온 상대만 맞이합니다.'
  };
  // 아군 중 누구라도 이 적의 위협 범위(이동 후 공격 가능한 칸)에 닿았는가.
  function inZone(e) {
    if (!allies().length) return false;
    const cells = threatCells(e);
    return allies().some(a => cells.has(keyOf(a.x, a.y)));
  }
  async function enemyAction(e) {
    if (e.hp <= 0 || !allies().length) return;
    const near = allies().sort((a, b) => dist(e, a) - dist(e, b))[0];
    const tag = AI_TAG(e);
    // 호뢰관: 화웅이 살아 있는 동안 동탁과 여포는 관문 안쪽에서 나오지 않는다.
    if (STAGE.id === 'ch3' && e.boss && !midBossDown() && !e.guardFront) return;
    // 수비 — 일정 거리 안에 아군이 없으면 그대로 진을 지킨다.
    if (tag === 'guard' && dist(e, near) > (e.guardRange || 4)) return;
    // 경계 — 위협 범위 밖에 있으면 움직이지 않는다. 다가가는 순간 반응한다.
    if (tag === 'zone' && !inZone(e)) return;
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
    } else if (tag !== 'guard' && e.mv && dist(e, near) <= (tag === 'charge' || STAGE.id === 'ch3' ? 99 : 8)) {
      // 돌격형은 거리와 무관하게 전진한다. 경계형은 8칸 안에서만 반응한다.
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
    if (S.busy || S.phase !== 'p' || S.over || isAdmin()) return;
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
  // 중간 보스(관문 선봉)를 먼저 베어야 최종 보스(여포)의 본진이 열린다.
  const midBossDown = () => !STAGE.midboss || (getUnit(STAGE.midboss)?.hp ?? 0) <= 0;
  const gateOpen = () => STAGE.id !== 'ch3' || midBossDown();
  function checkEnd() {
    if (S.over) return true;
    const won = BOSS_IDS().every(id => (getUnit(id)?.hp ?? 0) <= 0), lost = DEFEAT_IDS().some(id => getUnit(id).hp <= 0);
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
    const r = $('mapStage').getBoundingClientRect(), keep = .45;
    const lx = r.width * Math.max(0, S.zoom - keep), ly = r.height * Math.max(0, S.zoom - keep);
    S.pan.x = Math.max(-lx, Math.min(lx, S.pan.x)); S.pan.y = Math.max(-ly, Math.min(ly, S.pan.y));
  }
  function applyTransform() { clampPan(); $('world').style.transform = `translate(${S.pan.x}px,${S.pan.y}px) scale(${S.zoom})`; $('zoomReset').textContent = `${Math.round(S.zoom * 100)}%`; $('zoomIn').disabled = S.zoom >= 1.8; $('zoomOut').disabled = S.zoom <= .8; placeActionMenu(); placeForecast(); }
  function zoomBy(delta, anchor = null) {
    const next = Math.max(1, Math.min(2.2, Math.round((S.zoom + delta) * 10) / 10));
    if (next === S.zoom) return;
    // anchor(화면 좌표)가 있으면 그 지점이 같은 자리에 남도록 pan을 보정한다.
    if (anchor) {
      const r = $('mapStage').getBoundingClientRect();
      const ox = anchor.x - (r.left + r.width / 2), oy = anchor.y - (r.top + r.height / 2);
      const k = next / S.zoom;
      S.pan.x = ox - (ox - S.pan.x) * k; S.pan.y = oy - (oy - S.pan.y) * k;
    }
    S.zoom = next; applyTransform();
  }
  function resetMap() { S.zoom = 1; S.pan = { x: 0, y: 0 }; applyTransform(); }
  // 확대한 상태에서 선택한 장수를 화면 한가운데로 데려온다.
  function centerOn(u) {
    if (!u) return;
    const r = $('mapStage').getBoundingClientRect();
    const dx = ((u.x + .5) / MW - .5) * r.width, dy = ((u.y + .5) / MH - .5) * r.height;
    S.pan.x = -dx * S.zoom; S.pan.y = -dy * S.zoom; applyTransform();
  }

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
      const adminTip = `<div class="guide-card admin-guide">${icon('settings')}<h3>관리자 모드 · A</h3><p>상단 <strong>배치</strong> 버튼이나 <kbd>A</kbd> 키로 아군·적군을 원하는 칸에 직접 놓고, 그 상태로 전투를 시작할 수 있습니다.</p></div>`;
      showModal(STAGE.title + ' · 전술', 'TACTICAL FIELD GUIDE', `<p class="modal-intro">${STAGE.brief}</p><div class="guide-grid">${rows}${adminTip}</div>${STAGE.tips.map(t => `<p class="modal-note">${t}</p>`).join('')}`);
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
    if (ADMIN) closeAdmin();
    STAGE = stage; MAP = stage.map; TERRAIN_AT = CHAPTER_TERRAIN(stage);
    applyStageSize(stage);
    layoutWorld();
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
    renderObjective();
    drawDeployLayer(); if (isAdmin()) renderDeployMenu();
    // 지형 범례: 이 전장에 실제로 등장하는 지형만
    const used = new Set(STAGE.map.join('').split(''));
    const legendClass = { '.': 'plains', f: 'forest', w: 'moat', ':': 'ford', c: 'camp', g: 'gate', '#': 'woods' };
    $('terrainLegend').innerHTML = Object.keys(legendClass).filter(k => used.has(k))
      .map(k => `<span><i class="legend-${legendClass[k]}"></i>${TERRAIN_AT[k].name}</span>`).join('')
      + '<span><i class="legend-move"></i>이동</span><span><i class="legend-danger"></i>적 사거리</span>';
    // 작전 목표
    $('objectiveTitle').textContent = STAGE.bossName;
    $('objectiveNote').textContent = STAGE.goalNote.replace(/^승리:\s*/, '');
    renderObjective();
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
        <ul class="cs-meta"><li>${icon('formation')} 출격 ${stage.party.length}명${stage.units.filter(([id]) => { const d = unitDef(id); return d && d.team === 'p' && d.npc; }).length ? ` + 동맹 ${stage.units.filter(([id]) => { const d = unitDef(id); return d && d.team === 'p' && d.npc; }).length}명` : ''}</li><li>${icon('crown')} ${stage.bossName}</li><li>${icon('map')} ${stageSize(stage).w} × ${stageSize(stage).h}</li></ul>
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
    // 관리자 모드: 칸 클릭 = 선택한 유닛 이동/유닛 선택
    if (isAdmin()) {
      if (performance.now() < suppressClickUntil) return;
      const node = event.target.closest('[data-unit]'), point = node ? (()=>{const u=getUnit(node.dataset.unit);return [u.x,u.y]})() : cellFromEvent(event);
      const [ax, ay] = point; if (!inBounds(ax, ay)) return;
      adminPlaceAt(ax, ay); return;
    }
    if (performance.now() < suppressClickUntil || S.busy || S.phase !== 'p' || S.over) return;
    const node = event.target.closest('[data-unit]'), point = node ? (()=>{const u=getUnit(node.dataset.unit);return [u.x,u.y]})() : cellFromEvent(event);
    const [x,y] = point; if (!inBounds(x,y)) return;
    const occupant = at(x,y), u = selected();
    if (S.mode==='attack' && occupant?.team==='e' && u && inRange(u,dist(u,occupant))) {
      if (event.pointerType==='touch' && S.previewId!==occupant.id) { S.previewId=occupant.id; renderPreview(); drawOverlay(); return; }
      S.target=occupant.id; confirmAttack(); return;
    }
    if (S.mode==='attack' && occupant?.team==='e') { notify('사거리 밖의 적입니다. 사거리 안의 적을 선택하세요.'); return; }
    if (S.mode==='joint' && occupant?.team==='e') {
      if (!u || !duoFoes(u).includes(occupant)) { notify('관우와 장비 모두의 사거리 안에 있는 적을 고르세요.'); return; }
      if (event.pointerType==='touch' && S.previewId!==occupant.id) { S.previewId=occupant.id; renderPreview(); drawOverlay(); return; }
      S.target=occupant.id; confirmAttack(); return;
    }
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
    if (isAdmin()) { S.hover = [x, y]; drawOverlay(); inspectTerrain(x, y); return; }
    if (S.hover && S.hover[0]===x && S.hover[1]===y) return;
    S.hover=[x,y];inspectTerrain(x,y);S.path=[];updatePreview(x,y);
    if (S.mode==='move' && S.reach?.costs.has(keyOf(x,y)) && (!at(x,y)||at(x,y).id===S.selected)) S.path=pathTo(S.reach,x,y);
    drawOverlay();
  });
  $('mapStage').addEventListener('mouseleave',()=>{ S.hover=null;S.path=[];S.previewId=null;renderPreview();drawOverlay(); });
  $('mapStage').addEventListener('contextmenu',event=>{event.preventDefault(); if(isAdmin()){adminRevert();return;} cancelAction();});
  $('partyRoster').addEventListener('click',event=>{const card=event.target.closest('[data-ally]');if(!card)return;if(isAdmin()){adminSelectUnit(card.dataset.ally);return;}selectUnit(card.dataset.ally,true);});
  $('endTurn').onclick=endTurn;
  $('actionMenu').addEventListener('click',event=>{event.stopPropagation();
    if(isAdmin()){
      const ab=event.target.closest('[data-admin]'); if(!ab) return;
      const u=adminUnit(); if(!u) return;
      const act=ab.dataset.admin;
      if(act==='hold'){ u.done=!u.done; renderAll(); renderDeployMenu(); renderAdminList(); return; }
      if(act==='heal'){ u.hp=u.max; unitNodes.get(u.id)?.classList.remove('dead'); renderAll(); drawDeployLayer(); renderAdminList(); renderAdminPanel(); return; }
      if(act==='kill'){ u.hp = u.hp>0 ? 0 : u.max; unitNodes.get(u.id)?.classList.toggle('dead', u.hp<=0); renderAll(); drawDeployLayer(); renderAdminList(); renderAdminPanel(); return; }
      if(act==='strike'){ adminStrike(); return; }
      return;
    }
    const b=event.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;if(a==='attack')menuAttack();else if(a==='joint')enterJoint();else if(a==='skill')menuSkill();else if(a==='item')menuItem();else if(a==='wait')finishAction();else if(a==='cancel')cancelAction();});
  $('gridToggle').onclick=toggleGrid; $('threatToggle').onclick=toggleThreat;
  $('zoomIn').onclick=()=>zoomBy(.1); $('zoomOut').onclick=()=>zoomBy(-.1); $('zoomReset').onclick=resetMap;
  // 넓은 전장: 지도 위에서 휠을 굴리면 커서 지점 기준으로 확대/축소(페이지 스크롤은 막는다).
  $('mapStage').addEventListener('wheel', event => {
    if (event.target.closest('.action-pop')) return;
    event.preventDefault();
    zoomBy(event.deltaY < 0 ? .1 : -.1, { x: event.clientX, y: event.clientY });
  }, { passive: false });
  // 최소 확대(100%)로 돌아오면 자동으로 중앙 정렬.
  $('zoomReset').addEventListener('click', () => { S.pan = { x: 0, y: 0 }; applyTransform(); });
  $('focusMap').onclick=()=>{const u=selected()||focused(); if(S.zoom>1&&u){centerOn(u);notify(`${u.name}에게 시점을 맞췄습니다.`);}else{resetMap();notify('전장 지도를 원래 위치로 되돌렸습니다.');}};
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
  // 관리자 모드(배치)
  $('adminToggle')?.addEventListener('click', event => { event.stopPropagation(); isAdmin() ? closeAdmin() : openAdmin(); });
  $('adminClose')?.addEventListener('click', closeAdmin);
  $('adminCancel')?.addEventListener('click', cancelAdmin);
  $('adminApply')?.addEventListener('click', applyAdmin);
  $('adminCollapse')?.addEventListener('click', () => { $('adminModal').classList.toggle('collapsed'); });
  $('adminHold')?.addEventListener('click', () => { const u=adminUnit(); if(!u) return; u.done=!u.done; renderAll(); renderAdminList(); });
  $('adminHeal')?.addEventListener('click', () => { const u=adminUnit(); if(!u) return; u.hp=u.max; unitNodes.get(u.id)?.classList.remove('dead'); renderAll(); drawDeployLayer(); renderAdminList(); });
  $('adminAttack')?.addEventListener('click', adminStrike);
  $('adminKill')?.addEventListener('click', () => { const u=adminUnit(); if(!u) return; u.hp = u.hp>0 ? 0 : u.max; unitNodes.get(u.id)?.classList.toggle('dead', u.hp<=0); renderAll(); drawDeployLayer(); renderAdminList(); renderAdminPanel(); });
  $('adminAuto')?.addEventListener('click', () => {
    if (!ADMIN) return;
    for (const [id, x, y] of STAGE.units) { const u = getUnit(id); if (!u) continue; u.x = x; u.y = y; u.hp = u.max; u.done = false; unitNodes.get(id)?.classList.remove('dead'); }
    notify('기본 배치로 되돌렸습니다.');
    renderAll(); drawDeployLayer(); renderAdminList(); renderAdminPanel();
  });
  $('adminClear')?.addEventListener('click', () => {
    if (!ADMIN) return;
    const foes = enemies().sort((a, b) => (b.boss ? 1 : 0) - (a.boss ? 1 : 0));
    foes.forEach((u, i) => { let x = 1 + (i % (MW - 2)), y = 1 + Math.floor(i / (MW - 2)); if (adminBlocked(x, y) || at(x, y)?.id !== u.id) { for (const [cx, cy] of nearbyOpen(x, y)) { if (!at(cx, cy)) { x = cx; y = cy; break; } } } u.x = x; u.y = y; });
    notify('적군을 지도 가장자리로 치웠습니다. 원하는 곳에 다시 놓으세요.');
    renderAll(); drawDeployLayer(); renderAdminList();
  });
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
    if(event.key.toLowerCase()==='a'){isAdmin()?closeAdmin():openAdmin();return;}
    if(isAdmin()){
      if(event.key==='Escape'){closeAdmin();return;}
      if(/^[1-9]$/.test(event.key)){ const id=PARTY_IDS()[Number(event.key)-1]; if(id) adminSelectUnit(id); }
      return;
    }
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
  // 지도는 무대(.map-stage) 안에 비율을 유지한 채 '맞춤'으로 배치하고, 확대는 transform으로만 한다.
  function layoutWorld() {
    const stage = $('mapStage'); if (!stage) return;
    let sw = stage.clientWidth; const sh = stage.clientHeight;
    if (!sw || !sh) return;
    // 배치 패널이 떠 있으면 패널 왼쪽까지만 지도가 쓰이도록 폭을 줄인다.
    const panel = $('adminModal');
    const panelOpen = isAdmin() && panel && !panel.hidden && !panel.classList.contains('collapsed') && window.innerWidth > 1000;
    let offsetLeft = 0;
    if (panelOpen) {
      const sr = stage.getBoundingClientRect(), pr = panel.getBoundingClientRect();
      const avail = Math.max(240, pr.left - sr.left - 16);
      if (avail < sw) sw = avail;
      offsetLeft = 16;
    }
    const s = Math.min(sw / MW, sh / MH);
    const w = Math.round(MW * s), h = Math.round(MH * s);
    // 배치 패널이 지도 위를 덮지 않도록, 패널이 열려 있으면 지도를 왼쪽으로 붙인다.
    const room = document.querySelector('.battlefield-column')?.classList.contains('admin-room');
    const world = $('world');
    const fullW = stage.clientWidth;
    const left = panelOpen ? offsetLeft : Math.round((fullW - w) / 2);
    const top = Math.round((sh - h) / 2);
    const clip = $('worldClip');
    if (clip) { clip.style.width = `${w}px`; clip.style.height = `${h}px`; clip.style.left = `${left}px`; clip.style.top = `${top}px`; }
    world.style.width = '100%'; world.style.height = '100%';
    world.style.left = '0'; world.style.top = '0';
    document.documentElement.style.setProperty('--cw', `${(w / MW).toFixed(2)}px`);
  }
  window.addEventListener('resize', () => { layoutWorld(); applyTransform(); });
  if (window.ResizeObserver) new ResizeObserver(() => { layoutWorld(); applyTransform(); }).observe($('mapStage'));
  applyStageSize(STAGE); layoutWorld(); renderAll();{const f=getUnit(PARTY_IDS()[0]);inspectTerrain(f.x,f.y);}applyTransform();renderStage();renderChapterSelect();
  if(SAVED_AT_BOOT)setTimeout(()=>notify(`저장된 제${Number(STAGE.no)}장 · ${STAGE.title}을(를) 이어서 진행합니다.`),800);
  const anySave = CHAPTERS.some(c => { const rec = chapterProgress(c.id); return rec.save && validSave(c, rec.save); });
  // 해시(#ch3 등)로 특정 챕터를 지정한 경우에는 선택창을 띄우지 않는다.
  if(!anySave && !hashChapter) setTimeout(()=>{ if(!$('appModal').open && !S.busy) openChapterDialog(); }, 700);
  // A small, read-only inspection surface for local, automated gameplay checks.
  window.Oathbound = {
    getState:()=>structuredClone({...S,reach:null}),
    terrain:()=>MAP.slice(),
    chapters:()=>CHAPTERS.map(c=>({id:c.id,no:c.no,title:c.title,en:c.en,ko:c.ko,boss:c.boss,midboss:c.midboss||null,party:c.party,units:c.units.map(([id])=>id)})),
    stageInfo:()=>({id:STAGE.id,no:STAGE.no,title:STAGE.title,party:[...STAGE.party],boss:[...STAGE.boss],midboss:STAGE.midboss||null}),
    progress:()=>structuredClone(progress),
    select:selectUnit,
    reachOf:id=>[...reachable(getUnit(id)).costs.keys()],
    grantExp:(id,kind)=>grantExp(getUnit(id),kind),
    switchChapter:id=>{ setChapter(id); return S.chapter; },
    openChapterSelect:()=>{ openChapterDialog(); return true; },
    newSortie:id=>{ clearSave(id); setChapter(id); return S.chapter; },
    // --- QA 전용 훅(자동 테스트에서 이동 애니메이션 없이 전투를 확인) ---
    damage:(id, amount)=>{ const u=getUnit(id); if(!u) return false; u.hp=Math.max(0,u.hp-amount); if(u.hp<=0) unitNodes.get(id)?.classList.add('dead'); renderAll(); renderObjective(); return u.hp; },
    place:(id, x, y)=>{ const u=getUnit(id); if(!u) return false; u.x=x; u.y=y; S.origin=null; renderAll(); return true; },
    // --- 사이드 목표 · AI 성격 QA 훅 ---
    treasure:()=>({ def: STAGE.treasure ? {...STAGE.treasure} : null, state: S.treasure,
      badge: document.querySelector('.side-objective')?.innerText.replace(/\s+/g,' ').trim() || null }),
    claimTreasure:id=>claimTreasure(getUnit(id)),
    aiTag:id=>{ const u=getUnit(id); return u ? { tag: AI_TAG(u), label: AI_LABEL[AI_TAG(u)], inZone: inZone(u) } : null; },
    aiTags:()=>Object.fromEntries(S.units.filter(u=>u.team==='e').map(u=>[u.id, AI_TAG(u)])),
    zoneOf:id=>[...threatCells(getUnit(id))],
    duoCalc:(aId)=>{ const u=getUnit(aId); const mate=getUnit(duoPartner(aId)); return { stage:STAGE.id, ids:DUO_IDS, inList:DUO_IDS.includes(u.id), npc:!!u.npc, done:!!u.done, mate: mate && [mate.x,mate.y,mate.done,mate.hp], d: mate ? dist(u, mate) : null, rate: duoReady(u) }; },
    duoStatus:()=>({ ready:duoReadyAny(), foes:DUO_IDS.flatMap(id=>{ const u=getUnit(id); return u && duoReady(u) ? duoFoes(u).map(f=>f.id) : []; }) }),
    jointAttack:(aId, dId)=>{ const a=getUnit(aId), d=getUnit(dId); if(!a||!d||!duoReady(a)||!duoFoes(a).includes(d)) return false; S.selected=aId; S.focused=aId; S.phase='p'; S.busy=false; S.mode='joint'; S.target=dId; confirmAttack(); return true; }
  };
})();
