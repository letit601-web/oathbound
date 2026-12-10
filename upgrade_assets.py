# -*- coding: utf-8 -*-
"""
그래픽 업그레이드 빌드 스크립트.

같은 Kenney 팩 계열(https://github.com/mizael107/2d-assets → fantasy/medieval-rts)에서
- 지형: Medieval RTS 64×64 타일시트(잔디·돌)
- 유닛: Medieval RTS 유닛 스프라이트(assets/medieval/medievalRTS_spritesheet.png)
- 조경: 나무·바위·수풀(assets/medieval/environment/*)
- 소품: 막사·사령탑(assets/medieval/structures/*)

를 사용해 다음을 다시 만든다.
  assets/plains-map.png  1152×640 (18×10 칸, 64px/칸, 맵 좌표계와 동일)
  assets/units/*.png     128×160 카드 일러스트 + 지도 토큰(token_*.png)

  assets/plains-ch1.png  1152×640 (제1장, 18×10)
  assets/plains-ch3.png  1792×1152 (제3장 호뢰관, 28×18 — build_hulao.py에 위임)

실행: python3 upgrade_assets.py [--chapter=ch1|ch2|ch3] [--map-only]  (Pillow 필요)
"""
from PIL import Image, ImageDraw, ImageFilter
from pathlib import Path
import json, math, random, sys

A = Path('/home/user/oathbound/assets')
# 챕터별로 지형 JSON·난수 시드·출력 파일이 다르다.
CHAPTER = next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--chapter=')), 'ch2')
# 제3장 호뢰관은 28×18 전용 생성기로 위임한다(칸당 64px, 1792×1152).
if CHAPTER == 'ch3':
    import runpy
    runpy.run_path(str(Path(__file__).with_name('build_hulao.py')), run_name='__main__')
    raise SystemExit(0)
MAP_FILE = 'terrain.json' if CHAPTER == 'ch2' else f'terrain-{CHAPTER}.json'
OUT_FILE = 'plains-map.png' if CHAPTER == 'ch2' else f'plains-{CHAPTER}.png'
random.seed(23 if CHAPTER == 'ch2' else 71)
PACK = A / 'medieval'
OUT_UNITS = A / 'units'
OUT_UNITS.mkdir(parents=True, exist_ok=True)

CELL_PX = 64                       # 맵 한 칸의 출력 크기(px)
MAPW, MAPH = 18, 10
terrain = json.loads((A / MAP_FILE).read_text())
assert len(terrain) == MAPH and all(len(r) == MAPW for r in terrain)

# ---------------------------------------------------------------- 팔레트
# 바닥은 절차적으로 그린다(타일시트의 완전한 바닥 타일이 거의 없어 이음매가 생김).
# 실제 타일은 성 안 돌바닥 / 성문에만 사용한다.
GRASS_BASE = (118, 158, 104)
GRASS_LIGHT = (140, 176, 114)
GRASS_DARK = (100, 140, 92)
DIRT = (176, 156, 112)
DIRT_DARK = (150, 130, 92)

canvas = Image.new('RGB', (MAPW * CELL_PX, MAPH * CELL_PX), GRASS_BASE)
paint = ImageDraw.Draw(canvas)

# 1) 잔디: 큰 얼룩 + 잔디결
for _ in range(90):
    cx, cy = random.randrange(canvas.width), random.randrange(canvas.height)
    rw, rh = random.randrange(50, 190), random.randrange(30, 120)
    paint.ellipse((cx - rw, cy - rh, cx + rw, cy + rh), fill=random.choice([GRASS_LIGHT, GRASS_DARK, (126, 164, 108)]))
canvas = canvas.filter(ImageFilter.GaussianBlur(5))
canvas = canvas.convert('RGBA')
paint = ImageDraw.Draw(canvas)
for _ in range(7000):
    x, y = random.randrange(canvas.width), random.randrange(canvas.height)
    paint.point((x, y), fill=random.choice([GRASS_LIGHT, GRASS_DARK, (150, 182, 120)]))
for _ in range(2200):
    x, y = random.randrange(2, canvas.width - 3), random.randrange(2, canvas.height - 3)
    paint.line((x, y, x + random.choice([-1, 1, 2]), y - 2), fill=(150, 182, 120))

# 2) 흙길
path = [(2.4, 7.7), (3.6, 7.1), (4.9, 6.4), (6.2, 5.7), (7.4, 5.1), (8.6, 4.8), (9.9, 4.7), (11.4, 4.65)]
trail = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
td = ImageDraw.Draw(trail)
for i in range(len(path) - 1):
    x0, y0 = path[i]
    x1, y1 = path[i + 1]
    for s in range(30):
        f = s / 30
        px = (x0 + (x1 - x0) * f) * CELL_PX + random.uniform(-6, 6)
        py = (y0 + (y1 - y0) * f) * CELL_PX + random.uniform(-5, 5)
        td.ellipse((px - random.uniform(30, 38), py - random.uniform(19, 26),
                    px + random.uniform(30, 38), py + random.uniform(19, 26)), fill=(*DIRT, 242))
td.ellipse((1.9 * CELL_PX, 7.1 * CELL_PX, 4.3 * CELL_PX, 8.6 * CELL_PX), fill=(*DIRT, 242))
trail = trail.filter(ImageFilter.GaussianBlur(1.6))
canvas.alpha_composite(trail)
paint = ImageDraw.Draw(canvas)
for _ in range(300):
    seg = random.randrange(len(path) - 1)
    f = random.random()
    x0, y0 = path[seg]
    x1, y1 = path[seg + 1]
    px = (x0 + (x1 - x0) * f) * CELL_PX + random.uniform(-26, 26)
    py = (y0 + (y1 - y0) * f) * CELL_PX + random.uniform(-18, 18)
    c = random.choice([(202, 186, 146), (152, 132, 96), (216, 204, 168)])
    paint.ellipse((px - 2, py - 1.5, px + 2, py + 1.5), fill=c)

if CHAPTER == 'ch1':
    # 제1장 탁군 평야: 마른 길이 사방에서 모여든다(지형의 '.' 를 따라 그린다).
    #   서쪽 의병 진지 → 협로 → 남쪽 여울 → 동쪽 본진 / 북쪽 여울 → 북동 군량 주머니
    ROADS = [
        [(2.6, 8.1), (4.2, 7.4), (5.4, 6.7), (6.4, 6.2), (7.6, 6.15), (8.5, 6.35), (8.95, 6.5), (9.6, 6.6), (11.2, 6.7), (12.6, 6.9), (13.4, 6.5)],
        [(8.0, 6.2), (8.35, 5.0), (8.4, 3.6), (8.6, 2.9), (9.1, 2.55), (9.9, 2.75), (11.4, 2.9), (12.6, 2.55), (13.4, 1.9), (14.4, 1.55), (15.3, 1.6), (16.2, 1.6)],
        [(2.6, 8.1), (2.2, 6.6), (2.3, 4.6), (2.6, 3.2)],
    ]
    rd = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
    rdd = ImageDraw.Draw(rd)
    for trail in ROADS:
        for k in range(len(trail) - 1):
            x0, y0 = trail[k]
            x1, y1 = trail[k + 1]
            for st in range(26):
                f2 = st / 26
                px2 = (x0 + (x1 - x0) * f2) * CELL_PX + random.uniform(-6, 6)
                py2 = (y0 + (y1 - y0) * f2) * CELL_PX + random.uniform(-5, 5)
                rdd.ellipse((px2 - random.uniform(22, 28), py2 - random.uniform(14, 19),
                             px2 + random.uniform(22, 28), py2 + random.uniform(14, 19)), fill=(*DIRT, 226))
    # 본진 앞 다진 마당(동남쪽 'ccc' 타일 주변만)
    rdd.ellipse((12.0 * CELL_PX, 6.3 * CELL_PX, 16.6 * CELL_PX, 9.2 * CELL_PX), fill=(*DIRT, 232))
    rd = rd.filter(ImageFilter.GaussianBlur(1.6))
    canvas.alpha_composite(rd)
    paint = ImageDraw.Draw(canvas)
    # 길 위의 자갈·모래
    for trail in ROADS:
        for _ in range(110):
            t2 = random.randrange(len(trail) - 1)
            f2 = random.random()
            x0, y0 = trail[t2]
            x1, y1 = trail[t2 + 1]
            px2 = (x0 + (x1 - x0) * f2) * CELL_PX + random.uniform(-20, 20)
            py2 = (y0 + (y1 - y0) * f2) * CELL_PX + random.uniform(-14, 14)
            paint.ellipse((px2 - 2, py2 - 1.5, px2 + 2, py2 + 1.5),
                          fill=random.choice([(202, 186, 146), (152, 132, 96), (216, 204, 168)]))

if True:
    # 3) 물 — 제2장은 해자, 제1장은 강물 개울. 여울(’`)은 얕은 물로 건널 수 있다.
    #    칸 단위로 칠하면 물길이 끊겨 보이므로, 물 셀을 이어 붙인 마스크에 한 번에 그린다.
    from PIL import ImageFilter as _IF
    wet = [':'] if CHAPTER != 'ch1' else ['w', ':']     # 물로 칠할 지형 문자
    band = Image.new('L', canvas.size, 0)
    bd = ImageDraw.Draw(band)
    for y in range(MAPH):
        for x in range(MAPW):
            if terrain[y][x] in wet:
                # 칸 경계를 살짝 넘겨 이어 붙인다(끊김 방지)
                bd.rectangle((x * CELL_PX - 2, y * CELL_PX - 2, x * CELL_PX + CELL_PX + 1, y * CELL_PX + CELL_PX + 1), fill=255)
    if CHAPTER == 'ch1':
        WATER = (74, 122, 126); WATER_HI = (112, 164, 158); WATER_LO = (54, 96, 104)
        RIM = (86, 128, 106)
    else:
        WATER = (52, 96, 112); WATER_HI = (96, 146, 160); WATER_LO = (40, 78, 94)
        RIM = (122, 106, 78)
    # 물빛 바탕
    layer = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    ld.rectangle((0, 0, canvas.width, canvas.height), fill=(*WATER, 255))
    # 물결 — 길게 흐르는 선
    for _ in range(46 if CHAPTER == 'ch1' else 22):
        wy = random.randrange(0, canvas.height)
        wx = random.randrange(-40, canvas.width)
        ln = random.randrange(40, 150)
        ld.line((wx, wy, wx + ln, wy + random.choice([0, 0, -1, 1])), fill=(*WATER_HI, 150), width=2)
        ld.line((wx + 6, wy + 5, wx + ln - 8, wy + 6), fill=(*WATER_LO, 130), width=2)
    # 가운데는 조금 어둡게(물이 깊어 보이게)
    shade = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
    ImageDraw.Draw(shade).rectangle((0, 0, canvas.width, canvas.height), fill=(*WATER_LO, 40))
    layer = Image.alpha_composite(layer, shade)
    layer.putalpha(band)
    # 물가 — 마스크를 살짝 부풀린 테두리(흙빛)
    rim = band.filter(_IF.MaxFilter(5))
    rim_layer = Image.new('RGBA', canvas.size, (*RIM, 255))
    rim_layer.putalpha(Image.eval(rim, lambda v: 255 if v > 0 else 0).point(lambda v: int(v * 0.85)))
    canvas.alpha_composite(rim_layer)
    canvas.alpha_composite(layer)
    # 물가의 잔물결 테두리
    shore = band.filter(_IF.MaxFilter(3)).filter(_IF.GaussianBlur(1.2))
    shore_layer = Image.new('RGBA', canvas.size, (*WATER_HI, 255))
    shore_layer.putalpha(Image.eval(shore, lambda v: int(120 if v > 0 else 0)))
    mask_cut = Image.eval(band, lambda v: 255 if v == 0 else 0)
    shore_layer.putalpha(Image.composite(shore_layer.getchannel('A'), Image.new('L', canvas.size, 0), mask_cut))
    canvas.alpha_composite(shore_layer)

    # 3b) 갈대 개울의 갈대 — 물 위로 자란 갈대 줄기
    if CHAPTER == 'ch1':
        reeds = [(x, y) for y in range(MAPH) for x in range(MAPW) if terrain[y][x] == 'w']
        for (rx, ry) in reeds:
            for _ in range(7):
                px = rx * CELL_PX + random.randrange(6, 58)
                py = ry * CELL_PX + random.randrange(10, 56)
                h = random.randrange(8, 16)
                paint.line((px, py, px - 2, py - h), fill=random.choice([(120, 150, 104), (146, 172, 118)]), width=1)
                paint.line((px + 4, py, px + 5, py - h + 3), fill=(136, 162, 112), width=1)

    # 3c) 여울 — 물이 얕아 자갈이 비치고 발자국이 지나는 곳
    for y in range(MAPH):
        for x in range(MAPW):
            if terrain[y][x] != ':':
                continue
            x0, y0 = x * CELL_PX, y * CELL_PX
            ford = Image.new('RGBA', (CELL_PX, CELL_PX), (0, 0, 0, 0))
            fd = ImageDraw.Draw(ford)
            # 여울도 물이다 — 얕은 물빛으로 칠해 개울이 끊겨 보이지 않게 한다.
            fd.rectangle((0, 0, CELL_PX - 1, CELL_PX - 1), fill=(120, 160, 150, 255))
            for _ in range(6):
                wy = random.randrange(3, 60); wx = random.randrange(0, 48)
                fd.line((wx, wy, wx + random.randrange(8, 16), wy), fill=(154, 190, 172), width=2)
            for _ in range(76):
                gx = random.randrange(1, 62); gy = random.randrange(1, 62)
                r = random.choice([1, 1, 2])
                fd.ellipse((gx, gy, gx + r, gy + r), fill=random.choice([(188, 178, 148), (156, 148, 124), (204, 194, 162), (140, 132, 108)]))
            for _ in range(5):
                gx = random.randrange(4, 56); gy = random.randrange(6, 58)
                fd.line((gx, gy, gx + random.randrange(8, 16), gy), fill=(226, 220, 196), width=2)
            canvas.alpha_composite(ford, (x0, y0))

if True:
    # 4) 본진 마당(1장) / 성 안 광장(2장) — 실제 돌 타일 + 흙 얼룩
    # 광장 돌바닥: 절차적으로 그린 판석(타일 이음매 없이 넓게 깔리도록).
    YARD_BASE = (150, 144, 128)
    slab = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
    sdw = ImageDraw.Draw(slab)
    tile_w, tile_h = 34, 26
    for row in range(0, canvas.height // tile_h + 2):
        for col in range(0, canvas.width // tile_w + 2):
            x0 = col * tile_w + (12 if row % 2 else 0) - 12
            y0 = row * tile_h
            tone = random.choice([(158, 152, 134), (146, 140, 124), (164, 158, 140), (138, 132, 118)])
            sdw.rounded_rectangle((x0 + 1, y0 + 1, x0 + tile_w - 2, y0 + tile_h - 2), radius=2, fill=(*tone, 255))
            sdw.line((x0 + 3, y0 + 2, x0 + tile_w - 4, y0 + 2), fill=(182, 176, 156, 160), width=1)
            sdw.line((x0 + 3, y0 + tile_h - 3, x0 + tile_w - 4, y0 + tile_h - 3), fill=(112, 106, 94, 140), width=1)
    # 광장 밖은 잘라낸다.
    mask = Image.new('L', canvas.size, 0)
    md = ImageDraw.Draw(mask)
    for y in range(MAPH):
        for x in range(MAPW):
            if terrain[y][x] in ('c', 'g'):
                md.rectangle((x * CELL_PX, y * CELL_PX, x * CELL_PX + 63, y * CELL_PX + 63), fill=255)
    slab.putalpha(mask)
    canvas.alpha_composite(slab)
    # 타일을 붙인 뒤에는 alpha_composite가 다시 RGB 베이스를 흐리지 않도록 기준 팔레트를 고정한다.
    grass_base = canvas.copy()
    paint = ImageDraw.Draw(canvas)
    yard = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
    yd = ImageDraw.Draw(yard)
    # 마당 좌표 범위는 지형에서 구한다(챕터마다 위치가 다름).
    yard_cells = [(x, y) for y in range(MAPH) for x in range(MAPW) if terrain[y][x] in ('c', 'g')]
    if yard_cells:
        yx = [c[0] for c in yard_cells]; yy = [c[1] for c in yard_cells]
        for _ in range(420):
            px = random.uniform(min(yx) * CELL_PX, (max(yx) + 1) * CELL_PX)
            py = random.uniform(min(yy) * CELL_PX, (max(yy) + 1) * CELL_PX)
            if terrain[int(py // CELL_PX)][int(px // CELL_PX)] not in ('c', 'g'):
                continue
            r = random.uniform(2, 9)
            yd.ellipse((px - r, py - r * .55, px + r, py + r * .55),
                       fill=random.choice([(150, 132, 96, 70), (118, 102, 74, 55), (206, 194, 160, 50)]))
    canvas.alpha_composite(yard)
    paint = ImageDraw.Draw(canvas)

if CHAPTER != 'ch1':
    # 5) 성벽 — 위에서 본 두꺼운 돌벽 + 총안(crenellations). 바닥과 강하게 대비시킨다.
    for y in range(MAPH):
        for x in range(MAPW):
            if terrain[y][x] != 'D':
                continue
            px, py = x * CELL_PX, y * CELL_PX
            is_top = y == 0 or terrain[y - 1][x] != 'D'
            is_bottom = y == MAPH - 1 or terrain[y + 1][x] != 'D'
            is_left = x == 0 or terrain[y][x - 1] != 'D'
            is_right = x == MAPW - 1 or terrain[y][x + 1] != 'D'
            paint.rectangle((px, py, px + 63, py + 63), fill=(82, 84, 82))
            paint.rectangle((px + 4, py + 4, px + 59, py + 59), fill=(104, 106, 102))
            # 큰 돌 블록 + 이음매
            for by in range(py + 6, py + 58, 13):
                paint.line((px + 5, by, px + 58, by), fill=(78, 80, 78), width=2)
                off = 0 if (by // 13) % 2 == 0 else 11
                for bx in range(px + 7 + off, px + 57, 22):
                    paint.line((bx, by, bx, by + 13), fill=(78, 80, 78), width=2)
                    paint.line((bx + 1, by + 1, bx + 1, by + 12), fill=(126, 128, 122), width=1)
            # 위쪽 총안
            if is_top:
                paint.rectangle((px, py, px + 63, py + 11), fill=(228, 224, 208))
                for bx in range(0, 64, 16):
                    paint.rectangle((px + bx + 2, py + 1, px + bx + 12, py + 14), fill=(248, 244, 228))
                    paint.line((px + bx + 2, py + 14, px + bx + 12, py + 14), fill=(150, 148, 136))
            # 아래쪽 벽 그림자
            if is_bottom:
                paint.rectangle((px, py + 55, px + 63, py + 63), fill=(48, 50, 48))
                paint.line((px + 1, py + 55, px + 62, py + 55), fill=(160, 158, 146), width=2)
            if is_left:
                paint.rectangle((px, py, px + 5, py + 63), fill=(66, 68, 66))
            if is_right:
                paint.rectangle((px + 58, py, px + 63, py + 63), fill=(66, 68, 66))
            # 벽 위 통로의 밝은 줄
            if not is_top and not is_bottom:
                paint.line((px + 8, py + 32, px + 55, py + 32), fill=(118, 120, 114), width=2)

    # 6) 성문 — 넓은 아치 + 철문 + 문루 + 횃불
    gx = gy = None
    for y in range(MAPH):
        for x in range(MAPW):
            if terrain[y][x] == 'g':
                gx, gy = x, y
    assert gx is not None
    px, py = gx * CELL_PX, gy * CELL_PX
    # 문틀(성벽과 같은 돌)
    paint.rectangle((px, py, px + 63, py + 63), fill=(104, 106, 102))
    paint.rectangle((px + 3, py + 3, px + 60, py + 60), fill=(126, 118, 100))
    # 아치 개구부
    paint.pieslice((px + 7, py + 8, px + 56, py + 58), 180, 360, fill=(26, 22, 18))
    paint.rectangle((px + 7, py + 33, px + 56, py + 60), fill=(26, 22, 18))
    # 철문 격자
    for i in range(5):
        bx = px + 12 + i * 10
        paint.line((bx, py + 20, bx, py + 59), fill=(112, 96, 72), width=3)
    for i in range(4):
        by = py + 28 + i * 9
        paint.line((px + 9, by, px + 54, by), fill=(112, 96, 72), width=3)
    # 아치 하이라이트
    paint.arc((px + 7, py + 8, px + 56, py + 58), 180, 360, fill=(176, 166, 144), width=3)
    # 문루(위에서 본 나무 판자 지붕)
    paint.rectangle((px - 1, py - 2, px + 64, py + 14), fill=(120, 84, 52))
    for i in range(6):
        paint.line((px + i * 11, py - 2, px + i * 11, py + 14), fill=(96, 66, 40), width=1)
    paint.rectangle((px - 1, py - 3, px + 64, py + 1), fill=(150, 110, 70))
    # 횃불
    for tx in (px + 2, px + 61):
        paint.ellipse((tx - 7, py + 16, tx + 7, py + 30), fill=(58, 42, 28))
        paint.ellipse((tx - 5, py + 11, tx + 5, py + 25), fill=(238, 176, 78))
        paint.ellipse((tx - 2, py + 14, tx + 2, py + 22), fill=(252, 232, 168))

# 7) 수림 테두리 — 짙은 바닥 + 실제 나무/수풀 스프라이트
def env(name, height=64):
    im = Image.open(PACK / 'environment' / name).convert('RGBA')
    r = height / im.height
    return im.resize((max(1, round(im.width * r)), height), Image.LANCZOS)


PINES = ['env_02.png', 'env_04.png', 'env_03.png']
BUSHES = ['env_13.png', 'env_14.png', 'env_20.png']
under = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
ud = ImageDraw.Draw(under)
for y in range(MAPH):
    for x in range(MAPW):
        if terrain[y][x] != '#':
            continue
        cx, cy = x * CELL_PX + 32, y * CELL_PX + 32
        ud.ellipse((cx - 46, cy - 46, cx + 46, cy + 46), fill=(34, 64, 44, 255))
        ud.ellipse((cx - 34, cy - 38, cx + 34, cy + 28), fill=(26, 52, 36, 255))
canvas.alpha_composite(under)
for y in range(MAPH):
    for x in range(MAPW):
        if terrain[y][x] != '#':
            continue
        cx, cy = x * CELL_PX + 32, y * CELL_PX + 30
        roll = random.random()
        if roll < .5:
            tree = env(random.choice(PINES))
            canvas.alpha_composite(tree, (cx - tree.width // 2, cy - tree.height + 20))
        elif roll < .78:
            tree = env(random.choice(BUSHES))
            canvas.alpha_composite(tree, (cx - tree.width // 2, cy - tree.height + 24))
        else:
            rock = env('env_08.png')
            canvas.alpha_composite(rock, (cx - rock.width // 2, cy - rock.height + 26))

# 8) 갈대밭 — 수풀 클러스터
for y in range(MAPH):
    for x in range(MAPW):
        if terrain[y][x] != 'f':
            continue
        cx, cy = x * CELL_PX, y * CELL_PX
        for dx, dy, name, sc in [(10, 22, 'env_13.png', .75), (36, 30, 'env_14.png', .7), (20, 44, 'env_20.png', .65)]:
            im = env(name)
            im = im.resize((max(1, round(im.width * sc)), max(1, round(im.height * sc))), Image.LANCZOS)
            canvas.alpha_composite(im, (cx + dx, cy + dy))

# 9) 조경 소품 — 챕터마다 배치가 다르다.
def place(name, x, y, height):
    im = Image.open(PACK / 'structures' / name).convert('RGBA')
    r = height / im.height
    im = im.resize((max(1, round(im.width * r)), height), Image.LANCZOS)
    sh = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).ellipse((x - im.width * .4, y + height - 8, x + im.width * 1.05, y + height + 8),
                               fill=(20, 30, 20, 110))
    canvas.alpha_composite(sh.filter(ImageFilter.GaussianBlur(3)))
    canvas.alpha_composite(im, (int(x), int(y)))


def banner(px, py, h=52, color=(214, 190, 96)):
    paint.ellipse((px - 8, py - 3, px + 4, py + 4), fill=(30, 42, 30))
    paint.line((px, py, px, py - h), fill=(86, 68, 48), width=3)
    paint.polygon([(px + 1, py - h), (px + 27, py - h + 7), (px + 21, py - h + 18),
                   (px + 27, py - h + 29), (px + 1, py - h + 24)], fill=color, outline=(122, 98, 54))
    paint.line((px + 6, py - h + 6, px + 21, py - h + 11), fill=(148, 120, 64), width=1)
    paint.ellipse((px - 3, py - h - 4, px + 3, py - h + 2), fill=(214, 188, 112))


def campfire(cfx, cfy):
    paint.ellipse((cfx - 34, cfy - 12, cfx + 34, cfy + 16), fill=(92, 84, 68))
    for a in range(12):
        ang = a / 12 * math.tau
        paint.ellipse((cfx + math.cos(ang) * 29 - 5, cfy + math.sin(ang) * 13 - 4,
                       cfx + math.cos(ang) * 29 + 5, cfy + math.sin(ang) * 13 + 4), fill=(154, 146, 124))
    paint.rectangle((cfx - 15, cfy - 5, cfx + 15, cfy + 2), fill=(100, 74, 48))
    paint.rectangle((cfx - 12, cfy - 9, cfx + 12, cfy - 3), fill=(130, 96, 60))
    paint.polygon([(cfx - 11, cfy - 6), (cfx - 2, cfy - 32), (cfx + 7, cfy - 8)], fill=(224, 142, 58))
    paint.polygon([(cfx - 4, cfy - 9), (cfx + 1, cfy - 23), (cfx + 7, cfy - 9)], fill=(250, 208, 118))
    for i, (sx, sy, r) in enumerate([(cfx + 2, cfy - 42, 11), (cfx + 12, cfy - 58, 14), (cfx + 5, cfy - 76, 17)]):
        sm = Image.new('RGBA', (r * 2, r * 2), (0, 0, 0, 0))
        ImageDraw.Draw(sm).ellipse((0, 0, r * 2, int(r * 1.6)), fill=(216, 216, 206, 30 + i * 8))
        canvas.alpha_composite(sm.filter(ImageFilter.GaussianBlur(4)), (int(sx - r), int(sy - r)))


if CHAPTER == 'ch1':
    # 제1장 탁군 평야 — 동쪽 갈대밭 안쪽의 거병 본진. 천막·마차·통 + 깃발.
    for name, x, y, h in [('bandit-tent.png', 13.25, 7.15, 58), ('bandit-tent-blue.png', 15.05, 7.35, 46),
                          ('bandit-tent.png', 14.35, 5.85, 42), ('bandit-tent-blue.png', 12.55, 4.55, 38)]:
        tp = A / 'props' / name
        if tp.exists():
            im = Image.open(tp).convert('RGBA')
            r = h / im.height
            im = im.resize((max(1, round(im.width * r)), h), Image.LANCZOS)
            sh = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
            ImageDraw.Draw(sh).ellipse((x * CELL_PX - im.width * .45, y * CELL_PX + h - 7,
                                        x * CELL_PX + im.width * 1.05, y * CELL_PX + h + 7), fill=(20, 30, 20, 120))
            canvas.alpha_composite(sh.filter(ImageFilter.GaussianBlur(3)))
            canvas.alpha_composite(im, (int(x * CELL_PX), int(y * CELL_PX)))
    for name, x, y, h in [('bandit-wagon.png', 13.9, 6.2, 30), ('bandit-barrel.png', 15.35, 6.85, 15),
                          ('bandit-barrel.png', 12.85, 8.35, 14)]:
        pr = A / 'props' / name
        if pr.exists():
            im = Image.open(pr).convert('RGBA')
            r = h / im.height
            im = im.resize((max(1, round(im.width * r)), h), Image.LANCZOS)
            canvas.alpha_composite(im, (int(x * CELL_PX), int(y * CELL_PX)))
    for bx, by in [(13.15, 7.05), (15.15, 6.85), (12.45, 6.55), (14.65, 8.35)]:
        banner(bx * CELL_PX, by * CELL_PX, h=46)
    cfx, cfy = 14.05 * CELL_PX, 7.55 * CELL_PX
    campfire(cfx, cfy)
    # 북동 갈대 주머니 — 군량을 지키는 낡은 통(보물 칸 바로 옆)
    guard_barrel = A / 'props' / 'bandit-barrel.png'
    if guard_barrel.exists():
        gb = Image.open(guard_barrel).convert('RGBA')
        gr = 14 / gb.height
        gb = gb.resize((max(1, round(gb.width * gr)), 14), Image.LANCZOS)
        canvas.alpha_composite(gb, (int(17.15 * CELL_PX), int(0.45 * CELL_PX)))
    warm = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
    ImageDraw.Draw(warm).ellipse((cfx - 150, cfy - 120, cfx + 150, cfy + 120), fill=(255, 172, 74, 36))
    canvas.alpha_composite(warm.filter(ImageFilter.GaussianBlur(38)))
else:
    place('structure_02.png', 12.55 * CELL_PX, 1.30 * CELL_PX, 54)
    place('structure_05.png', 15.30 * CELL_PX, 1.25 * CELL_PX, 48)
    place('structure_12.png', 16.15 * CELL_PX, 4.55 * CELL_PX, 34)
    place('structure_19.png', 14.10 * CELL_PX, 7.55 * CELL_PX, 44)
    for bx, by in [(13.05, 2.35), (15.95, 2.55), (12.55, 7.35), (16.45, 7.05)]:
        banner(bx * CELL_PX, by * CELL_PX)
    cfx, cfy = 14.35 * CELL_PX, 4.35 * CELL_PX
    campfire(cfx, cfy)
    warm = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
    ImageDraw.Draw(warm).ellipse((cfx - 150, cfy - 120, cfx + 150, cfy + 120), fill=(255, 172, 74, 40))
    canvas.alpha_composite(warm.filter(ImageFilter.GaussianBlur(38)))

# 10) 소품 — 성 안 마당(제2장)
if CHAPTER != 'ch1':
    for name, x, y, h in [('bandit-barrel.png', 12.15, 5.85, 17), ('bandit-barrel.png', 16.42, 4.05, 16),
                          ('bandit-wagon.png', 15.65, 5.55, 36)]:
        p = A / 'props' / name
        if not p.exists():
            continue
        im = Image.open(p).convert('RGBA')
        r = h / im.height
        im = im.resize((max(1, round(im.width * r)), h), Image.LANCZOS)
        canvas.alpha_composite(im, (int(x * CELL_PX), int(y * CELL_PX)))

# 11) 빛
warm = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
ImageDraw.Draw(warm).ellipse((cfx - 150, cfy - 120, cfx + 150, cfy + 120), fill=(255, 172, 74, 40))
canvas.alpha_composite(warm.filter(ImageFilter.GaussianBlur(38)))
light = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
ld = ImageDraw.Draw(light)
if CHAPTER == 'ch1':
    # 오후 햇살이 서쪽에서 비스듬히. 평야는 전체적으로 환하고 노랗다.
    ld.ellipse((-340, -240, 900, 640), fill=(255, 244, 196, 42))
    ld.ellipse((520, 220, 1420, 980), fill=(250, 226, 168, 22))
else:
    ld.ellipse((-300, -260, 1000, 700), fill=(255, 242, 200, 22))
    ld.ellipse((620, 160, 1500, 940), fill=(255, 230, 176, 14))
canvas.alpha_composite(light.filter(ImageFilter.GaussianBlur(80)))

canvas.convert('RGB').save(A / OUT_FILE, optimize=True)
print(CHAPTER, 'map ->', OUT_FILE, canvas.size)
# 기본 실행은 예전처럼 지도 + 유닛 카드를 모두 만들고,
# --map-only면 지도만(카드 PNG를 덮어쓰지 않음), --units면 카드만 만든다.
if '--map-only' in sys.argv and '--units' not in sys.argv:
    raise SystemExit(0)

if '--units' in sys.argv:
    # ------------------------------------------------------------ 유닛 카드
  UNIT_MAP = {
    'liubei', 'guanyu', 'zhangfei', 'luzhi', 'gongsun', 'jiao', 'liang', 'bao', 'elite', 'bozai',
}
ACCENT = {
    'liubei': (132, 172, 100), 'guanyu': (108, 158, 130), 'zhangfei': (156, 112, 72),
    'luzhi': (162, 180, 202), 'gongsun': (204, 212, 216), 'jiao': (226, 196, 116),
    'liang': (210, 176, 100), 'bao': (198, 152, 86), 'elite': (222, 192, 112), 'bozai': (196, 140, 88),
}

for key in UNIT_MAP:
    art = Image.open(PACK / 'units' / f'{key}.png').convert('RGBA')
    big = art.resize((art.width * 5, art.height * 5), Image.NEAREST)
    card = Image.new('RGBA', (128, 160), (0, 0, 0, 0))
    accent = ACCENT[key]
    bg = Image.new('RGBA', card.size, (24, 32, 30, 255))
    bd = ImageDraw.Draw(bg)
    for i in range(160):
        f = i / 160
        bd.line((0, i, 128, i), fill=(int(24 + 18 * f), int(32 + 24 * f), int(30 + 14 * f), 255))
    bd.ellipse((10, 20, 156, 156), fill=(*accent, 26))
    bd.ellipse((28, 34, 118, 118), fill=(*accent, 18))
    card.alpha_composite(bg)
    # 캐릭터 발밑 그림자 + 스프라이트
    sh = Image.new('RGBA', card.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).ellipse((34, 132, 96, 146), fill=(6, 10, 8, 150))
    card.alpha_composite(sh.filter(ImageFilter.GaussianBlur(3)))
    card.alpha_composite(big, ((128 - big.width) // 2, 136 - big.height))
    # 하단 페이드
    fade = Image.new('RGBA', card.size, (0, 0, 0, 0))
    fd = ImageDraw.Draw(fade)
    for i in range(34):
        fd.line((0, 126 + i, 128, 126 + i), fill=(10, 16, 14, int(150 * i / 34)))
    card.alpha_composite(fade)
    card.save(OUT_UNITS / f'{key}.png', optimize=True)
print('units', len(UNIT_MAP))

# ---------------------------------------------------------------- 지도 토큰
# 유닛 스프라이트는 64×64 셀 안에 작게 그려져 있어, 알파 경계로 잘라낸 뒤 확대해 쓴다.
for key in UNIT_MAP:
    src = Image.open(PACK / 'units' / f'{key}.png').convert('RGBA')
    bbox = src.split()[3].point(lambda a: 255 if a > 8 else 0).getbbox()
    art = src.crop(bbox) if bbox else src
    pad = Image.new('RGBA', (art.width + 2, art.height + 1), (0, 0, 0, 0))
    pad.alpha_composite(art, (1, 0))
    token = pad.resize((pad.width * 6, pad.height * 6), Image.NEAREST)
    token.save(OUT_UNITS / f'token_{key}.png', optimize=True)
print('tokens', len(UNIT_MAP))
