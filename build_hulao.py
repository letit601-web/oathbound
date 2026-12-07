# -*- coding: utf-8 -*-
"""
호뢰관(제3장) 전장 생성기.

제2장 광종성·제1장 탁군 평야와 같은 팔레트/스프라이트를 쓰되, 28×18 칸의
넓은 협곡 지형을 새로 그린다.

  서쪽  : 동맹군 진지(흙길, 갈대밭, 깃발 천막)
  중앙  : 바위 산맥 사이로 난 산길이 하나의 관문으로 모인다
  관문  : 호뢰관 성벽(H)과 단 하나의 관문(p, 아치·철문·횃불)
  동쪽  : 동탁군 본진 마당(b) — 막사·사령탑·화톳불·동탁 깃발

실행: python3 upgrade_assets.py --chapter=ch3   (Pillow 필요)
출력: assets/plains-ch3.png (1792×1152, 칸당 64px)
"""
from PIL import Image, ImageDraw, ImageFilter
from pathlib import Path
import json, math, random

random.seed(31)
A = Path('/home/user/oathbound/assets')
PACK = A / 'medieval'
CELL = 64
terrain = json.loads((A / 'terrain-ch3.json').read_text())
MAPH, MAPW = len(terrain), len(terrain[0])
canvas = Image.new('RGB', (MAPW * CELL, MAPH * CELL), (120, 148, 104))
paint = ImageDraw.Draw(canvas)

GRASS = [(116, 148, 102), (130, 160, 110), (104, 136, 94)]
DIRT = (168, 146, 104)
DIRT_DARK = (144, 122, 86)
ROCK = (112, 108, 100)
ROCK_DARK = (84, 82, 78)
ROCK_LIGHT = (146, 142, 130)

# 1) 바닥: 마른 잔디 + 모래 얼룩
for _ in range(160):
    cx, cy = random.randrange(canvas.width), random.randrange(canvas.height)
    rw, rh = random.randrange(60, 240), random.randrange(40, 150)
    paint.ellipse((cx - rw, cy - rh, cx + rw, cy + rh), fill=random.choice(GRASS))
canvas = canvas.filter(ImageFilter.GaussianBlur(6)).convert('RGBA')
paint = ImageDraw.Draw(canvas)
for _ in range(9000):
    x, y = random.randrange(canvas.width), random.randrange(canvas.height)
    paint.point((x, y), fill=random.choice([(150, 176, 120), (96, 126, 88), (176, 176, 132)]))

# 2) 흙길 — 서쪽 진지에서 관문(p)까지, 두 갈래가 하나로 모인다
tiles = [(x, y) for y in range(MAPH) for x in range(MAPW) if terrain[y][x] in 'Mfb']
trail = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
td = ImageDraw.Draw(trail)
for (x, y) in tiles:
    if random.random() < .55:
        continue
    px, py = x * CELL + 32, y * CELL + 32
    td.ellipse((px - random.uniform(20, 34), py - random.uniform(16, 26),
                px + random.uniform(20, 34), py + random.uniform(16, 26)), fill=(*DIRT, 120))
td.ellipse((0.4 * CELL, 7.4 * CELL, 3.4 * CELL, 11.4 * CELL), fill=(*DIRT, 150))
trail = trail.filter(ImageFilter.GaussianBlur(2))
canvas.alpha_composite(trail)
paint = ImageDraw.Draw(canvas)

# 3) 산맥(v): 이어진 바위 능선 — 칸 경계를 지우고 덩어리로 그린다
RIDGE = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
rd = ImageDraw.Draw(RIDGE)
for y in range(MAPH):
    for x in range(MAPW):
        if terrain[y][x] != 'v':
            continue
        px, py = x * CELL, y * CELL
        # 바닥 그늘(가장자리는 투명하게 번짐)
        rd.ellipse((px - 18, py - 10, px + 82, py + 74), fill=(72, 78, 64, 210))
        for i in range(2):
            rd.ellipse((px + random.randrange(-8, 24), py + random.randrange(-4, 30),
                        px + random.randrange(40, 86), py + random.randrange(44, 80)),
                       fill=random.choice([(84, 86, 72, 230), (70, 74, 62, 230)]))
RIDGE = RIDGE.filter(ImageFilter.GaussianBlur(1.2))
canvas.alpha_composite(RIDGE)
paint = ImageDraw.Draw(canvas)
for y in range(MAPH):
    for x in range(MAPW):
        if terrain[y][x] != 'v':
            continue
        px, py = x * CELL, y * CELL
        for i in range(3):
            cx = px + random.randrange(2, 62)
            cy = py + random.randrange(48, 66)
            hh = random.randrange(40, 54)
            ww = random.randrange(48, 66)
            shade = random.choice([(146, 140, 124), (130, 126, 112), (158, 150, 132)])
            dark = tuple(max(0, c - 48) for c in shade)
            paint.polygon([(cx, cy - hh), (cx - ww // 2, cy + 2), (cx + ww // 2, cy + 2)], fill=shade)
            paint.polygon([(cx, cy - hh), (cx + ww // 2, cy + 2), (cx + ww // 6, cy + 4)], fill=dark)
            if y == 1 and random.random() < .5:
                paint.polygon([(cx, cy - hh), (cx - ww // 8, cy - hh + 9), (cx + ww // 8, cy - hh + 9)],
                              fill=(228, 232, 228))
        # 자락 풀
        for i in range(2):
            bx, by = px + random.randrange(-4, 44), py + random.randrange(46, 62)
            paint.ellipse((bx, by, bx + random.randrange(12, 24), by + random.randrange(5, 10)),
                          fill=(78, 100, 68))

# 3b) 산길(M): 칸 중심을 잇는 하나의 연속된 길
ROAD = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
rdo = ImageDraw.Draw(ROAD)
mt = {(x, y) for y in range(MAPH) for x in range(MAPW) if terrain[y][x] == 'M'}
for (x, y) in mt:
    cx, cy = x * CELL + 32, y * CELL + 32
    rdo.ellipse((cx - 38, cy - 34, cx + 38, cy + 34), fill=(154, 142, 116, 255))
for (x, y) in mt:
    for dx, dy in ((1, 0), (0, 1)):
        if (x + dx, y + dy) in mt:
            x0, y0 = x * CELL + 32, y * CELL + 32
            rdo.line((x0, y0, x0 + dx * 32 + 2, y0 + dy * 32 + 2), fill=(154, 142, 116, 255), width=60 + (8 if dx else 0))
ROAD = ROAD.filter(ImageFilter.GaussianBlur(1.6))
canvas.alpha_composite(ROAD)
paint = ImageDraw.Draw(canvas)
for y in range(MAPH):
    for x in range(MAPW):
        if terrain[y][x] != 'M':
            continue
        px, py = x * CELL, y * CELL
        for i in range(10):
            sx = px + random.randrange(2, 54)
            sy = py + random.randrange(6, 56)
            sw = random.randrange(3, 8)
            paint.ellipse((sx, sy, sx + sw, sy + sw * .7), fill=random.choice([(128, 120, 102), (184, 174, 150), (112, 106, 92)]))

# 4) 성벽(H): 위에서 본 두툼한 석벽 + 총안
for y in range(MAPH):
    for x in range(MAPW):
        if terrain[y][x] != 'H':
            continue
        px, py = x * CELL, y * CELL
        up = y == 0 or terrain[y - 1][x] == 'H'
        down = y == MAPH - 1 or terrain[y + 1][x] == 'H'
        paint.rectangle((px, py, px + 63, py + 63), fill=(96, 92, 86))
        paint.rectangle((px + 3, py + 3, px + 60, py + 60), fill=(126, 120, 112))
        for by in range(py + 6, py + 58, 12):
            paint.line((px + 4, by, px + 59, by), fill=(88, 84, 78), width=2)
            off = 0 if (by // 12) % 2 == 0 else 10
            for bx in range(px + 6 + off, px + 58, 20):
                paint.line((bx, by, bx, by + 12), fill=(88, 84, 78), width=2)
        if not up:
            paint.rectangle((px, py, px + 63, py + 9), fill=(214, 208, 192))
            for bx in range(0, 64, 16):
                paint.rectangle((px + bx + 3, py + 1, px + bx + 12, py + 12), fill=(238, 232, 216))
        if not down:
            paint.rectangle((px, py + 57, px + 63, py + 63), fill=(52, 50, 46))
        paint.line((px, py + random.randrange(22, 40), px + 63, py + random.randrange(22, 40)),
                   fill=(110, 104, 96), width=1)

# 5) 관문(p): 아치 + 철문 + 문루 + 횃불, 좌우 성루
gx = gy = None
for y in range(MAPH):
    for x in range(MAPW):
        if terrain[y][x] == 'p':
            gx, gy = x, y
assert gx is not None, '관문(p) 타일이 없습니다'
px, py = gx * CELL, gy * CELL


def tower(tx, ty, w=76, h=96):
    """성벽 위에 세운 망루(위에서 본 사각 탑 + 지붕)."""
    paint.rectangle((tx, ty - h, tx + w, ty), fill=(120, 114, 104))
    paint.rectangle((tx + 6, ty - h + 8, tx + w - 6, ty - 6), fill=(146, 140, 128))
    for by in range(ty - h + 10, ty - 8, 11):
        paint.line((tx + 7, by, tx + w - 7, by), fill=(104, 98, 90), width=2)
    paint.polygon([(tx - 8, ty - h + 2), (tx + w // 2, ty - h - 26), (tx + w + 8, ty - h + 2)],
                  fill=(96, 58, 44))
    paint.polygon([(tx - 8, ty - h + 2), (tx + w // 2, ty - h - 26), (tx + w // 2, ty - h + 2)],
                  fill=(120, 74, 54))
    paint.rectangle((tx + w // 2 - 7, ty - h + 16, tx + w // 2 + 7, ty - 22), fill=(44, 34, 26))


tower(px - 62, py - 4, 62, 104)
tower(px + 62, py - 4, 62, 104)
paint.rectangle((px - 2, py - 6, px + 65, py + 69), fill=(112, 106, 96))
paint.pieslice((px + 6, py + 6, px + 57, py + 58), 180, 360, fill=(26, 20, 16))
paint.rectangle((px + 6, py + 30, px + 57, py + 62), fill=(26, 20, 16))
for i in range(5):
    bx = px + 11 + i * 10
    paint.line((bx, py + 18, bx, py + 62), fill=(126, 100, 66), width=3)
for i in range(4):
    by = py + 26 + i * 9
    paint.line((px + 8, by, px + 55, by), fill=(126, 100, 66), width=3)
paint.arc((px + 6, py + 6, px + 57, py + 58), 180, 360, fill=(188, 176, 152), width=3)
# 문루(루프)
paint.rectangle((px - 8, py - 12, px + 71, py + 6), fill=(138, 100, 60))
for i in range(7):
    paint.line((px - 6 + i * 11, py - 12, px - 6 + i * 11, py + 6), fill=(106, 76, 46), width=1)
paint.polygon([(px - 14, py - 12), (px + 32, py - 38), (px + 78, py - 12)], fill=(92, 54, 42))
paint.polygon([(px - 14, py - 12), (px + 32, py - 38), (px + 32, py - 12)], fill=(116, 70, 52))
# 횃불
for tx in (px + 2, px + 61):
    paint.ellipse((tx - 7, py + 28, tx + 7, py + 42), fill=(56, 40, 26))
    paint.ellipse((tx - 5, py + 22, tx + 5, py + 38), fill=(236, 158, 66))
    paint.ellipse((tx - 2, py + 26, tx + 2, py + 35), fill=(252, 232, 172))

# 6) 관문 마당(b): 작은 판석 + 마당을 두른 낮은 담장
YARD = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
yd = ImageDraw.Draw(YARD)
tw, th = 19, 15
for row in range(0, canvas.height // th + 2):
    for col in range(0, canvas.width // tw + 2):
        x0 = col * tw + (10 if row % 2 else 0) - 10
        y0 = row * th
        tone = random.choice([(118, 108, 90), (104, 96, 80), (130, 120, 100), (112, 104, 86)])
        yd.rectangle((x0, y0, x0 + tw - 1, y0 + th - 1), fill=(72, 66, 54, 255))
        yd.rectangle((x0 + 1, y0 + 1, x0 + tw - 2, y0 + th - 2), fill=(*tone, 255))
mask = Image.new('L', canvas.size, 0)
md = ImageDraw.Draw(mask)
for y in range(MAPH):
    for x in range(MAPW):
        if terrain[y][x] == 'b':
            md.rectangle((x * CELL, y * CELL, x * CELL + 63, y * CELL + 63), fill=255)
YARD.putalpha(mask)
canvas.alpha_composite(YARD.filter(ImageFilter.GaussianBlur(.8)))
# 마당 경계 담장
paint = ImageDraw.Draw(canvas)
for y in range(MAPH):
    for x in range(MAPW):
        if terrain[y][x] != 'b':
            continue
        px, py = x * CELL, y * CELL
        if terrain[y - 1][x] != 'b':
            paint.rectangle((px, py - 5, px + 63, py + 4), fill=(96, 92, 84))
            paint.rectangle((px, py - 5, px + 63, py - 1), fill=(176, 168, 148))
        if terrain[y + 1][x] != 'b':
            paint.rectangle((px, py + 59, px + 63, py + 64), fill=(96, 92, 84))
        if terrain[y][x - 1] != 'b':
            paint.rectangle((px - 5, py, px + 4, py + 63), fill=(96, 92, 84))
            paint.rectangle((px - 5, py, px - 1, py + 63), fill=(176, 168, 148))
        if terrain[y][x + 1] != 'b':
            paint.rectangle((px + 59, py, px + 64, py + 63), fill=(96, 92, 84))

# 7) 갈대밭(f): 수풀 클러스터


def env(name, height=64):
    im = Image.open(PACK / 'environment' / name).convert('RGBA')
    r = height / im.height
    return im.resize((max(1, round(im.width * r)), height), Image.LANCZOS)


for y in range(MAPH):
    for x in range(MAPW):
        if terrain[y][x] != 'f':
            continue
        cx, cy = x * CELL, y * CELL
        for dx, dy, name, sc in [(8, 20, 'env_13.png', .78), (34, 28, 'env_14.png', .72), (18, 44, 'env_20.png', .66)]:
            im = env(name)
            im = im.resize((max(1, round(im.width * sc)), max(1, round(im.height * sc))), Image.LANCZOS)
            canvas.alpha_composite(im, (cx + dx, cy + dy))

# 8) 수림(#) 테두리 — 검은 숲 벽
paint = ImageDraw.Draw(canvas)
for y in range(MAPH):
    for x in range(MAPW):
        if terrain[y][x] != '#':
            continue
        cx, cy = x * CELL + 32, y * CELL + 32
        paint.ellipse((cx - 44, cy - 44, cx + 44, cy + 44), fill=(36, 58, 40))
        paint.ellipse((cx - 32, cy - 34, cx + 32, cy + 26), fill=(28, 46, 32))
for y in range(MAPH):
    for x in range(MAPW):
        if terrain[y][x] != '#':
            continue
        cx, cy = x * CELL + 32, y * CELL + 28
        if random.random() < .6:
            tree = env(random.choice(['env_02.png', 'env_04.png', 'env_03.png']))
        else:
            tree = env(random.choice(['env_13.png', 'env_20.png']))
        canvas.alpha_composite(tree, (cx - tree.width // 2, cy - tree.height + 20))

# 9) 동탁군 진영 — 사령탑·천막·마차·화톳불·깃발


def prop(name, x, y, h):
    p = A / 'props' / name
    if not p.exists():
        return
    im = Image.open(p).convert('RGBA')
    r = h / im.height
    im = im.resize((max(1, round(im.width * r)), h), Image.LANCZOS)
    sh = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).ellipse((x - im.width * .45, y + h - 7, x + im.width * 1.05, y + h + 7), fill=(18, 16, 14, 130))
    canvas.alpha_composite(sh.filter(ImageFilter.GaussianBlur(3)))
    canvas.alpha_composite(im, (int(x), int(y)))


def tent(name, cx, cy, h):
    p = A / 'props' / name
    if not p.exists():
        return
    im = Image.open(p).convert('RGBA')
    r = h / im.height
    im = im.resize((max(1, round(im.width * r)), h), Image.LANCZOS)
    canvas.alpha_composite(im, (int(cx - im.width / 2), int(cy - im.height)))


for name, tx, ty, h in [('structure_02.png', 24.3, 6.6, 72), ('structure_05.png', 25.8, 8.4, 62),
                        ('structure_12.png', 25.6, 11.4, 48), ('structure_19.png', 21.0, 11.2, 58)]:
    im = Image.open(PACK / 'structures' / name).convert('RGBA')
    r = h / im.height
    im = im.resize((max(1, round(im.width * r)), h), Image.LANCZOS)
    canvas.alpha_composite(im, (int((tx - .5) * CELL), int((ty - .5) * CELL)))
tent('bandit-tent.png', 22.4 * CELL, 7.5 * CELL, 66)
tent('bandit-tent-blue.png', 20.7 * CELL, 11.0 * CELL, 54)
prop('bandit-wagon.png', 24.0 * CELL, 11.0 * CELL, 34)
prop('bandit-barrel.png', 26.1 * CELL, 7.4 * CELL, 16)
prop('bandit-barrel.png', 21.2 * CELL, 5.6 * CELL, 15)
# 동맹군 진지 천막
tent('bandit-tent-blue.png', 2.0 * CELL, 12.5 * CELL, 52)
prop('bandit-barrel.png', 2.4 * CELL, 8.2 * CELL, 15)


def banner(bx, by, h=52, color=(196, 84, 66)):
    paint = ImageDraw.Draw(canvas)
    paint.ellipse((bx - 8, by - 3, bx + 4, by + 4), fill=(30, 30, 26))
    paint.line((bx, by, bx, by - h), fill=(84, 66, 46), width=3)
    paint.polygon([(bx + 1, by - h), (bx + 27, by - h + 7), (bx + 21, by - h + 18),
                   (bx + 27, by - h + 29), (bx + 1, by - h + 24)], fill=color, outline=(104, 62, 44))
    paint.ellipse((bx - 3, by - h - 4, bx + 3, by - h + 2), fill=(220, 196, 120))


for bx, by in [(21.2, 6.2), (26.4, 8.6), (20.8, 12.6), (23.2, 13.0)]:
    banner(bx * CELL, by * CELL, 64)
for bx, by in [(2.2, 9.0), (6.2, 13.0)]:
    banner(bx * CELL, by * CELL, 46, color=(92, 132, 176))


def campfire(cfx, cfy):
    paint = ImageDraw.Draw(canvas)
    paint.ellipse((cfx - 32, cfy - 11, cfx + 32, cfy + 15), fill=(88, 80, 66))
    for a in range(12):
        ang = a / 12 * math.tau
        paint.ellipse((cfx + math.cos(ang) * 27 - 5, cfy + math.sin(ang) * 12 - 4,
                       cfx + math.cos(ang) * 27 + 5, cfy + math.sin(ang) * 12 + 4), fill=(150, 142, 120))
    paint.rectangle((cfx - 14, cfy - 5, cfx + 14, cfy + 2), fill=(100, 74, 48))
    paint.polygon([(cfx - 10, cfy - 6), (cfx - 2, cfy - 30), (cfx + 7, cfy - 8)], fill=(226, 140, 56))
    paint.polygon([(cfx - 4, cfy - 9), (cfx + 1, cfy - 22), (cfx + 7, cfy - 9)], fill=(250, 208, 118))


campfire(23.9 * CELL, 9.2 * CELL)
campfire(2.6 * CELL, 10.8 * CELL)

# 10) 빛: 해질녘 — 서쪽에서 붉은 빛, 동쪽 관문은 그림자
light = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
ld = ImageDraw.Draw(light)
ld.ellipse((-420, -300, 1100, 760), fill=(255, 198, 136, 74))
ld.ellipse((980, 60, 2200, 1200), fill=(74, 48, 42, 56))
canvas.alpha_composite(light.filter(ImageFilter.GaussianBlur(90)))
dust = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
dd = ImageDraw.Draw(dust)
for _ in range(400):
    x, y = random.randrange(canvas.width), random.randrange(canvas.height)
    dd.point((x, y), fill=(255, 236, 198, random.randrange(20, 70)))
canvas.alpha_composite(dust)

canvas.convert('RGB').save(A / 'plains-ch3.png', optimize=True)
print('ch3 map ->', (A / 'plains-ch3.png'), canvas.size)
