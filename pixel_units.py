# -*- coding: utf-8 -*-
"""
병종이 한눈에 보이는 유닛 픽셀 아트.

기존 Kenney 64×64 RTS 스프라이트는 셀 안에서 캐릭터가 20px 남짓이라
지도 위에서 무기(검·창·활)와 기병의 말이 뭉개졌다. 이 모듈은 36×44 도트
캔버스에 실루엣이 뚜렷한 스프라이트를 직접 그린다.

- 검병: 방패 + 비껴 든 검
- 기병: 옆모습 말 + 기수 + 기창
- 창병: 머리보다 긴 세로 창
- 궁병: 시위를 당긴 활 + 화살
- 힐러: 지팡이 + 후광
- 술사: 부채·지팡이와 불꽃
- 두목: 왕관 + 대검
- 황건: 노란 두건 + 도끼/몽둥이

실행: python3 pixel_units.py  → /tmp/sprite_sheet.png 로 확인용 시트 출력
"""
from PIL import Image, ImageDraw
from pathlib import Path
import sys

W, H = 40, 48


def new():
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def px(d, x, y, c):
    d.point((x, y), fill=c)


def rect(d, x0, y0, x1, y1, c):
    d.rectangle((x0, y0, x1, y1), fill=c)


def foot_shadow(d, cx=20, y=46):
    d.ellipse((cx - 10, y - 2, cx + 10, y + 1), fill=(18, 28, 22, 80))


def legs(d, cx, tunic, boot=(58, 44, 34), skin=(232, 196, 152)):
    rect(d, cx - 6, 36, cx - 2, 44, tunic)
    rect(d, cx + 2, 36, cx + 6, 44, tunic)
    rect(d, cx - 7, 43, cx - 1, 46, boot)
    rect(d, cx + 1, 43, cx + 7, 46, boot)


def torso(d, cx, top, bottom, tunic, trim, belt=(70, 54, 40)):
    d.polygon([(cx - 7, top), (cx + 7, top), (cx + 6, bottom), (cx - 6, bottom)], fill=tunic)
    # 어깨 견갑
    d.ellipse((cx - 11, top - 3, cx - 4, top + 4), fill=trim)
    d.ellipse((cx + 4, top - 3, cx + 11, top + 4), fill=trim)
    # 가슴 장식(금색 세로선)
    rect(d, cx - 1, top + 2, cx + 1, bottom - 5, trim)
    # 벨트
    rect(d, cx - 6, bottom - 4, cx + 6, bottom - 1, belt)


def arms(d, cx, top, skin=(232, 196, 152), sleeve=None, hand_y=None):
    """양팔: 어깨에서 내려온 소매 + 손. hand_y를 주면 그 높이에서 손을 그린다."""
    sleeve = sleeve or (0, 0, 0, 0)
    for sx in (-1, 1):
        x = cx + sx * 9
        rect(d, x - 2, top + 1, x + 2, top + 10, sleeve)
        hy = top + 9 if hand_y is None else hand_y
        rect(d, x - 2, hy - 2, x + 2, hy + 2, skin)


def head(d, cx, cy, skin, hair, helm=None, beard=None):
    # 목
    rect(d, cx - 2, cy + 5, cx + 2, cy + 9, skin)
    d.ellipse((cx - 7, cy - 7, cx + 7, cy + 7), fill=skin)
    # 눈썹 + 눈
    rect(d, cx - 4, cy - 2, cx - 1, cy - 1, hair)
    rect(d, cx + 1, cy - 2, cx + 4, cy - 1, hair)
    rect(d, cx - 4, cy, cx - 2, cy + 1, (40, 34, 30))
    rect(d, cx + 2, cy, cx + 4, cy + 1, (40, 34, 30))
    if beard:
        d.polygon([(cx - 7, cy + 1), (cx + 7, cy + 1), (cx + 5, cy + 11), (cx, cy + 14), (cx - 5, cy + 11)], fill=beard)
        d.line((cx - 2, cy + 5, cx + 2, cy + 5), fill=(90, 70, 56))
    if helm == 'plate':
        d.pieslice((cx - 8, cy - 9, cx + 8, cy + 5), 180, 360, fill=(178, 186, 192))
        rect(d, cx - 8, cy - 3, cx + 8, cy - 1, (150, 158, 166))
        rect(d, cx - 1, cy - 2, cx + 1, cy + 3, (150, 158, 166))
        rect(d, cx - 1, cy - 13, cx + 1, cy - 9, (198, 96, 68))
        rect(d, cx - 3, cy - 12, cx + 3, cy - 11, (198, 96, 68))
    elif helm == 'turban':
        d.pieslice((cx - 8, cy - 10, cx + 8, cy + 3), 180, 360, fill=(216, 190, 98))
        rect(d, cx - 8, cy - 5, cx + 8, cy - 2, (234, 210, 124))
        rect(d, cx + 6, cy - 4, cx + 12, cy + 2, (216, 190, 98))
        rect(d, cx + 8, cy, cx + 12, cy + 6, (200, 174, 88))
    elif helm == 'crown':
        rect(d, cx - 7, cy - 9, cx + 7, cy - 4, (226, 190, 96))
        for dx in (-6, -2, 2, 6):
            d.polygon([(cx + dx - 2, cy - 9), (cx + dx, cy - 16), (cx + dx + 2, cy - 9)], fill=(242, 212, 126))
        rect(d, cx - 7, cy - 5, cx + 7, cy - 4, (170, 134, 62))
    elif helm == 'hat':
        d.polygon([(cx - 5, cy - 7), (cx, cy - 18), (cx + 5, cy - 7)], fill=(206, 174, 90))
        rect(d, cx - 10, cy - 8, cx + 10, cy - 5, (180, 150, 72))
        rect(d, cx - 10, cy - 5, cx + 10, cy - 3, (156, 128, 60))
    elif helm == 'hood':
        d.pieslice((cx - 9, cy - 10, cx + 9, cy + 5), 180, 360, fill=hair)
    else:
        d.pieslice((cx - 7, cy - 9, cx + 7, cy + 1), 180, 360, fill=hair)
        rect(d, cx - 7, cy - 4, cx - 6, cy + 2, hair)
        rect(d, cx + 6, cy - 4, cx + 7, cy + 2, hair)


def sword(d, cx, cy, blade=(226, 234, 238), hilt=(150, 112, 62), length=16, width=2):
    """오른손(cx+9)에서 비껴 든 검. cy는 손 높이. 날은 손에서 머리 위까지."""
    hx = cx + 9
    rect(d, hx - 2, cy - 2, hx + 2, cy + 2, (232, 196, 152))
    # 손잡이 + 코등이
    rect(d, hx - 1, cy + 2, hx + 1, cy + 4, hilt)
    rect(d, hx - 2 - width - 1, cy - 4, hx + 2 + width + 1, cy - 2, hilt)
    # 날
    d.polygon([(hx - width, cy - 4), (hx + width, cy - 4), (hx + width, cy - 4 - length),
               (hx, cy - 6 - length), (hx - width, cy - 4 - length)], fill=blade)
    d.line((hx, cy - 4 - length + 1, hx, cy - 5), fill=(176, 190, 196))


def shield(d, cx, cy, base=(47, 90, 69), rim=(216, 192, 122)):
    d.ellipse((cx - 13, cy - 5, cx - 1, cy + 11), fill=rim)
    d.ellipse((cx - 11, cy - 3, cx - 3, cy + 9), fill=base)
    rect(d, cx - 9, cy, cx - 5, cy + 1, rim)
    rect(d, cx - 7, cy - 2, cx - 6, cy + 6, rim)


def spear(d, cx, cy, shaft=(138, 104, 58), tip=(216, 228, 232)):
    """머리보다 훨씬 긴 세로 창. cy는 손 높이. 자루는 손에서 30px 위까지."""
    hx = cx + 9
    rect(d, hx - 1, cy - 30, hx + 1, cy + 14, shaft)
    # 창날(잎사귀 모양)
    d.polygon([(hx - 3, cy - 30), (hx + 3, cy - 30), (hx + 2, cy - 37), (hx, cy - 41), (hx - 2, cy - 37)], fill=tip)
    d.line((hx, cy - 39, hx, cy - 31), fill=(166, 180, 188))
    # 붉은 술
    rect(d, hx - 3, cy - 30, hx + 3, cy - 26, (188, 86, 62))
    d.polygon([(hx - 3, cy - 26), (hx + 3, cy - 26), (hx + 1, cy - 22), (hx - 1, cy - 22)], fill=(160, 68, 50))
    rect(d, hx - 2, cy - 2, hx + 2, cy + 2, (232, 196, 152))


def bow(d, cx, cy):
    """왼쪽으로 당긴 활 + 오른쪽을 향한 화살. cy는 가슴 높이."""
    ax, ay = cx - 13, cy
    d.arc((ax - 9, ay - 15, ax + 11, ay + 15), 250, 110, fill=(154, 110, 62), width=3)
    # 시위
    d.line((ax - 2, ay - 13, ax - 2, ay + 13), fill=(236, 238, 234))
    # 화살
    d.line((ax - 2, ay, cx + 18, ay), fill=(206, 172, 112))
    d.polygon([(cx + 18, ay), (cx + 24, ay - 2), (cx + 24, ay + 2)], fill=(214, 224, 228))
    d.line((cx + 19, ay - 3, cx + 16, ay), fill=(196, 96, 72))
    d.line((cx + 19, ay + 3, cx + 16, ay), fill=(196, 96, 72))
    # 시위 당기는 손
    d.ellipse((ax - 5, ay - 3, ax + 1, ay + 3), fill=(232, 196, 152))


def staff(d, cx, cy, orb=(240, 214, 132), shaft=(120, 88, 50), glow=None):
    hx = cx + 10
    rect(d, hx - 1, cy - 22, hx + 1, cy + 16, shaft)
    if glow:
        d.ellipse((hx - 8, cy - 34, hx + 8, cy - 18), fill=glow)
    d.ellipse((hx - 5, cy - 31, hx + 5, cy - 21), fill=orb)
    d.ellipse((hx - 2, cy - 29, hx + 1, cy - 26), fill=(255, 246, 214))
    rect(d, hx - 2, cy - 2, hx + 2, cy + 2, (232, 196, 152))


def axe(d, cx, cy, blade=(200, 208, 212), shaft=(120, 88, 50)):
    hx = cx + 9
    rect(d, hx - 1, cy - 20, hx + 1, cy + 14, shaft)
    d.polygon([(hx + 1, cy - 20), (hx + 11, cy - 22), (hx + 11, cy - 8), (hx + 1, cy - 8)], fill=blade)
    rect(d, hx + 1, cy - 21, hx + 11, cy - 19, (170, 178, 182))
    rect(d, hx - 2, cy - 2, hx + 2, cy + 2, (232, 196, 152))


def horse(d, cx, cy, body=(126, 88, 56), mane=(58, 38, 26), blanket=(52, 86, 70)):
    """옆모습 말. cy는 등 높이. 오른쪽을 본다."""
    # 꼬리
    d.polygon([(cx - 16, cy - 1), (cx - 24, cy + 5), (cx - 21, cy + 14), (cx - 15, cy + 7)], fill=mane)
    # 다리 4개
    for lx in (-13, -7, 5, 11):
        rect(d, cx + lx - 1, cy + 6, cx + lx + 2, cy + 21, body)
        rect(d, cx + lx - 2, cy + 20, cx + lx + 3, cy + 22, (48, 34, 24))
    # 몸통
    d.ellipse((cx - 17, cy - 3, cx + 14, cy + 10), fill=body)
    # 목
    d.polygon([(cx + 7, cy + 2), (cx + 14, cy - 16), (cx + 21, cy - 14), (cx + 16, cy + 4)], fill=body)
    # 머리
    d.ellipse((cx + 13, cy - 22, cx + 25, cy - 10), fill=body)
    d.polygon([(cx + 22, cy - 19), (cx + 29, cy - 17), (cx + 23, cy - 11)], fill=body)
    # 갈기
    d.polygon([(cx + 7, cy), (cx + 14, cy - 17), (cx + 17, cy - 16), (cx + 11, cy + 2)], fill=mane)
    d.polygon([(cx + 13, cy - 20), (cx + 11, cy - 24), (cx + 16, cy - 18)], fill=mane)
    # 눈 + 고삐
    rect(d, cx + 21, cy - 16, cx + 22, cy - 15, (30, 26, 22))
    # 안장 담요
    d.polygon([(cx - 9, cy - 2), (cx + 7, cy - 2), (cx + 5, cy + 6), (cx - 7, cy + 6)], fill=blanket)
    rect(d, cx - 8, cy - 3, cx + 6, cy - 2, (222, 198, 132))


def rider(d, cx, cy, tunic, trim, skin, hair, helm=None, beard=None):
    torso(d, cx, cy - 10, cy + 2, tunic, trim)
    arms(d, cx, cy - 9, sleeve=tunic)
    head(d, cx, cy - 17, skin, hair, helm=helm, beard=beard)


def draw_unit(kind):
    im, d = new()
    if kind == 'liubei':
        legs(d, 20, (52, 84, 112))
        torso(d, 20, 23, 37, (74, 122, 152), (208, 220, 226))
        arms(d, 20, 24, sleeve=(74, 122, 152))
        head(d, 20, 16, (232, 196, 152), (58, 46, 38), helm='plate')
        shield(d, 13, 26)
        sword(d, 20, 28, length=24)
    elif kind == 'guanyu':
        horse(d, 18, 26, body=(120, 82, 52), mane=(52, 34, 24), blanket=(50, 84, 68))
        rider(d, 18, 25, (58, 100, 78), (200, 178, 108), (208, 150, 112), (52, 44, 38), helm='plate', beard=(66, 54, 44))
        # 청룡언월도: 자루는 기수 오른쪽, 큰 초승달 날은 머리 위 바깥쪽
        d.line((30, 30, 35, 2), fill=(128, 92, 52), width=2)
        d.polygon([(33, 2), (43, -6), (44, 4), (38, 12), (34, 8)], fill=(216, 228, 232))
        d.polygon([(35, 4), (42, -2), (42, 4), (38, 9)], fill=(182, 198, 206))
        rect(d, 28, 24, 33, 28, (198, 178, 112))
    elif kind == 'zhangfei':
        legs(d, 20, (98, 70, 50))
        torso(d, 20, 23, 37, (134, 96, 66), (188, 152, 92))
        arms(d, 20, 24, sleeve=(134, 96, 66))
        head(d, 20, 16, (202, 148, 110), (34, 30, 28), helm='plate', beard=(40, 32, 28))
        spear(d, 20, 27)
    elif kind == 'luzhi':
        # 긴 도포
        d.polygon([(20 - 9, 24), (20 + 9, 24), (20 + 11, 46), (20 - 11, 46)], fill=(146, 158, 184))
        rect(d, 20 - 3, 24, 20 + 3, 46, (178, 188, 208))
        rect(d, 20 - 10, 33, 20 + 10, 36, (200, 192, 152))
        arms(d, 20, 25, sleeve=(146, 158, 184))
        head(d, 20, 16, (226, 200, 172), (228, 224, 210), helm='hood')
        d.polygon([(14, 22), (26, 22), (24, 40), (16, 40)], fill=(232, 228, 214))   # 흰 수염
        staff(d, 20, 28, orb=(196, 226, 190), glow=(196, 226, 190, 70))
    elif kind == 'gongsun':
        horse(d, 18, 26, body=(208, 204, 192), mane=(152, 150, 142), blanket=(86, 104, 126))
        rider(d, 18, 25, (170, 182, 194), (228, 234, 238), (226, 190, 150), (60, 54, 48), helm='plate')
        # 기창: 말 머리 옆으로 길게 겨눈 랜스(손에서 바깥으로)
        d.line((22, 30, 42, 32), fill=(140, 106, 60), width=2)
        d.polygon([(41, 31), (46, 32), (41, 34)], fill=(216, 228, 232))
        rect(d, 21, 27, 27, 32, (196, 176, 110))
    elif kind == 'jiao':
        d.polygon([(20 - 10, 24), (20 + 10, 24), (20 + 12, 46), (20 - 12, 46)], fill=(196, 166, 84))
        rect(d, 20 - 3, 24, 20 + 3, 46, (232, 208, 130))
        rect(d, 20 - 11, 32, 20 + 11, 36, (150, 118, 56))
        arms(d, 20, 25, sleeve=(196, 166, 84))
        head(d, 20, 16, (226, 196, 156), (60, 50, 40), helm='hat', beard=(96, 78, 54))
        staff(d, 20, 28, orb=(248, 196, 108), glow=(248, 180, 88, 90))
    elif kind in ('bao', 'liang'):
        cape = (150, 58, 48) if kind == 'liang' else (104, 82, 46)
        d.polygon([(20 - 11, 22), (20 + 11, 22), (20 + 15, 46), (20 - 15, 46)], fill=cape)
        legs(d, 20, (120, 100, 56))
        torso(d, 20, 23, 38, (162, 134, 70), (224, 198, 112))
        arms(d, 20, 24, sleeve=(162, 134, 70))
        head(d, 20, 16, (214, 170, 122), (56, 44, 34), helm='crown', beard=(74, 56, 42))
        sword(d, 20, 28, blade=(228, 236, 238), length=20, width=3)
    elif kind == 'elite':
        legs(d, 20, (118, 90, 60))
        torso(d, 20, 23, 37, (146, 114, 76), (198, 166, 98))
        arms(d, 20, 24, sleeve=(146, 114, 76))
        head(d, 20, 16, (206, 158, 118), (58, 46, 36), helm='turban')
        axe(d, 20, 27)
    elif kind == 'archer':
        legs(d, 20, (86, 108, 70))
        torso(d, 20, 23, 37, (108, 134, 84), (198, 182, 114))
        arms(d, 20, 24, sleeve=(108, 134, 84))
        head(d, 20, 16, (216, 170, 126), (56, 46, 36), helm='turban')
        # 등 뒤 화살통
        d.polygon([(11, 20), (16, 18), (18, 32), (13, 33)], fill=(128, 96, 60))
        for i in range(3):
            rect(d, 12 + i * 2, 14, 13 + i * 2, 20, (206, 190, 140))
        bow(d, 20, 26)
    elif kind == 'bozai':
        legs(d, 20, (110, 86, 60))
        torso(d, 20, 23, 37, (128, 100, 70), (178, 148, 90))
        arms(d, 20, 24, sleeve=(128, 100, 70))
        head(d, 20, 16, (198, 148, 108), (50, 40, 32), helm='turban')
        # 몽둥이
        hx = 29
        rect(d, hx - 1, 14, hx + 1, 34, (118, 86, 52))
        d.ellipse((hx - 5, 8, hx + 5, 18), fill=(142, 106, 66))
        d.ellipse((hx - 3, 10, hx + 3, 16), fill=(158, 120, 76))
    return im


UNITS = ['liubei', 'guanyu', 'zhangfei', 'luzhi', 'gongsun', 'jiao', 'bao', 'liang', 'elite', 'archer', 'bozai']


def sheet(scale=6):
    cols = 6
    rows = (len(UNITS) + cols - 1) // cols
    pad = 8
    cw, ch = W * scale, H * scale
    out = Image.new('RGBA', (cols * (cw + pad) + pad, rows * (ch + pad + 14) + pad), (30, 34, 40, 255))
    dd = ImageDraw.Draw(out)
    for i, k in enumerate(UNITS):
        art = draw_unit(k).resize((cw, ch), Image.NEAREST)
        x = (i % cols) * (cw + pad) + pad
        y = (i // cols) * (ch + pad + 14) + pad + 12
        # 체커 배경
        for yy in range(0, ch, 12):
            for xx in range(0, cw, 12):
                if (xx // 12 + yy // 12) % 2 == 0:
                    dd.rectangle((x + xx, y + yy, x + xx + 11, y + yy + 11), fill=(46, 52, 58, 255))
        out.alpha_composite(art, (x, y))
        dd.text((x, y - 11), k, fill=(250, 230, 150))
    return out


OUT = Path('assets/units')

def export():
    OUT.mkdir(parents=True, exist_ok=True)
    for kind in UNITS:
        art = draw_unit(kind)
        token = art.crop((0, 0, W, H))
        token.resize((token.width * 6, token.height * 6), Image.NEAREST).save(OUT / f'token_{kind}.png', optimize=True)
        # 카드: 128×160 안에 전신이 들어오도록 3배(120×144)로 배치
        big = token.resize((token.width * 3, token.height * 3), Image.NEAREST)
        card = Image.new('RGBA', (128, 160), (0, 0, 0, 0))
        bg = Image.new('RGBA', (128, 160), (22, 30, 28, 255))
        bd = ImageDraw.Draw(bg)
        for i in range(160):
            f = i / 160
            bd.line((0, i, 128, i), fill=(int(22 + 18 * f), int(30 + 24 * f), int(28 + 14 * f), 255))
        card.alpha_composite(bg)
        px = (128 - big.width) // 2
        py = 152 - big.height
        sh = Image.new('RGBA', (128, 160), (0, 0, 0, 0))
        ImageDraw.Draw(sh).ellipse((34, 140, 94, 154), fill=(6, 10, 8, 150))
        card.alpha_composite(sh)
        card.alpha_composite(big, (px, py))
        fade = Image.new('RGBA', (128, 160), (0, 0, 0, 0))
        fd = ImageDraw.Draw(fade)
        for i in range(40):
            fd.line((0, 118 + i, 128, 118 + i), fill=(10, 16, 14, int(160 * i / 40)))
        card.alpha_composite(fade)
        card.save(OUT / f'{kind}.png', optimize=True)
    print('exported', len(UNITS), 'units ->', OUT)


if __name__ == '__main__':
    if '--export' in sys.argv:
        export()
        sheet().save('/tmp/sprite_sheet.png')
    else:
        sheet().save('/tmp/sprite_sheet.png')
    print('sheet -> /tmp/sprite_sheet.png')
