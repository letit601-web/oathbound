from PIL import Image, ImageDraw, ImageFilter, ImageChops
from pathlib import Path
import random, json, math
random.seed(12)
A=Path('/home/user/oathbound/assets')
raw=Image.open(A/'tiles/tiny-town.png').convert('RGBA')
palette={
 (63,38,49):(48,58,48),(61,33,45):(43,51,43),(38,43,68):(38,51,48),
 (132,198,105):(139,162,105),(71,159,74):(81,123,75),(101,165,86):(109,143,87),(139,216,125):(165,182,117),
 (234,165,108):(198,173,121),(235,166,108):(198,173,121),(189,108,74):(144,112,76),(190,108,73):(144,112,76),
 (192,203,220):(192,197,179),(193,204,221):(192,197,179),(139,155,180):(142,160,149),(140,156,181):(142,160,149),
 (90,105,136):(91,117,115),(82,96,124):(79,104,104),(81,96,125):(79,104,104),
 (195,75,53):(155,84,58),(242,132,98):(195,129,84),(118,59,54):(101,72,51),
 (253,190,83):(211,180,97),(227,134,40):(178,142,65),(252,188,143):(224,190,135),
}
pix=raw.load()
for y in range(raw.height):
 for x in range(raw.width):
  r,g,b,a=pix[x,y]
  if a and (r,g,b) in palette: pix[x,y]=(*palette[(r,g,b)],a)
raw.save(A/'tiles/tiny-town-muted.png')
# A low-contrast recolor of Demetrius's CC0 water tile from the same GitHub collection.
waterraw=Image.open(A/'references/oga-16x16-tileset-water-grass-and-sand_voda_pesok_trava_revision_2.png').convert('RGB').crop((0,0,16,16))
water=Image.new('RGB',(16,16));wp=water.load()
for y in range(16):
 for x in range(16):
  r,g,b=waterraw.getpixel((x,y));v=(r+g+b)/3;f=(v-130)/125
  wp[x,y]=(int(54+f*13),int(100+f*17),int(113+f*16))
water.save(A/'tiles/sea.png')

# ---------------------------------------------------------------------------
# Chapter 02 - 광종성 (Guangzong). The Yellow Turban host holds a walled
# stronghold on the east bank; a moat with a single west gate guards the
# approach. The allied levy camps on the western meadow.
# ---------------------------------------------------------------------------
W,H,C=576,320,32
GRASS=(139,162,105);G2=(131,154,98);G3=(147,170,111);G4=(122,146,92);G5=(152,174,116)
DIRT=(163,144,100);D2=(173,153,108);D3=(151,133,93)
terrain=[
 "##################",
 "#.........w.DDDDD#",
 "#..f......w.DcccD#",
 "#.....f.f.w.DcccD#",
 "#.f..f....w.DcccD#",
 "#...........DcccD#",
 "#......f....gcccD#",
 "#.f.....f.w.DcccD#",
 "#.....f...w.DDDDD#",
 "##################",
]
# walls: solid forest border on every edge, castle inside
terrain=[('#'*18 if i in (0,9) else '#'+row[1:-1]+'#') for i,row in enumerate(terrain)]
assert len(terrain)==10 and all(len(r)==18 for r in terrain)

im=Image.new('RGB',(W,H),GRASS)
d=ImageDraw.Draw(im)
# large soft meadow patches
for i in range(64):
 cx,cy=random.randrange(-50,W+50),random.randrange(-40,H+40)
 rw,rh=random.randrange(60,170),random.randrange(30,90)
 patch=Image.new('L',(W,H),0);pd=ImageDraw.Draw(patch)
 pd.ellipse((cx-rw,cy-rh,cx+rw,cy+rh),fill=random.randrange(35,80))
 im.paste(Image.new('RGB',(W,H),random.choice([G2,G3,G4])),(0,0),patch)
# fine grain
for i in range(70000):
 x=random.randrange(W);y=random.randrange(H)
 c=im.getpixel((x,y))
 if c[1]>c[0] and c[1]>c[2]: d.point((x,y),fill=random.choice([G2,G3,G4,(120,144,89),G5]))
# small grass tufts
for i in range(1900):
 x=random.randrange(2,W-3);y=random.randrange(2,H-3)
 c=im.getpixel((x,y))
 if c[1]>c[0] and c[1]>c[2]:
  col=random.choice([(120,144,89),G5])
  d.point((x,y),fill=col);d.point((x+1,y-1),fill=col);d.point((x+2,y),fill=col)
# trampled ground under the camp
campmask=Image.new('L',(W,H),0);cd=ImageDraw.Draw(campmask)
cd.ellipse((12.6*C,1.4*C,16.4*C,5.4*C),fill=210)
cd.ellipse((9.4*C,2.4*C,12.8*C,5.8*C),fill=110)
im.paste(Image.new('RGB',(W,H),DIRT),(0,0),campmask)
for i in range(11000):
 x=random.randrange(W);y=random.randrange(H)
 if campmask.getpixel((x,y))>80:
  d.point((x,y),fill=random.choice([D2,D3,(168,148,104)]))
# worn track: marching column -> camp
track=[(2.4,7.6),(3.6,7.0),(4.8,6.4),(6.0,5.6),(7.2,4.8),(8.4,4.6),(9.6,4.6),(10.8,4.5),(11.6,4.5)]
for i in range(len(track)-1):
 x0,y0=track[i];x1,y1=track[i+1]
 for t in range(64):
  f=t/64
  px_=(x0+(x1-x0)*f)*C+random.uniform(-8,8)
  py_=(y0+(y1-y0)*f)*C+random.uniform(-7,7)
  d.ellipse((px_-8,py_-5,px_+8,py_+5),fill=random.choice([DIRT,D2,D3]))
# pebbles
for i in range(220):
 seg=random.randrange(len(track)-1);t=random.random()
 x0,y0=track[seg];x1,y1=track[seg+1]
 px_=(x0+(x1-x0)*t)*C+random.uniform(-10,10);py_=(y0+(y1-y0)*t)*C+random.uniform(-8,8)
 d.point((px_,py_),fill=random.choice([(196,186,156),(120,106,78),(210,200,170)]))

# ---- 광종성: moat, stone yard, wall band, gatehouse ----
for y in range(10):
 for x in range(18):
  t=terrain[y][x]
  if t=='w':
   d.rectangle((x*C,y*C,x*C+C-1,y*C+C-1),fill=(52,92,104))
   for i in range(26):
    px,py=x*C+random.randrange(C),y*C+random.randrange(C)
    d.point((px,py),fill=random.choice([(66,108,120),(44,80,92),(78,124,132)]))
   d.line((x*C,y*C+2,x*C+C,y*C+2),fill=(92,132,138),width=1)
  elif t=='c':
   d.rectangle((x*C,y*C,x*C+C-1,y*C+C-1),fill=(146,132,102))
   for i in range(40):
    px,py=x*C+random.randrange(C),y*C+random.randrange(C)
    d.point((px,py),fill=random.choice([(138,124,96),(156,142,112),(128,116,90)]))
  elif t=='g':
   d.rectangle((x*C,y*C,x*C+C-1,y*C+C-1),fill=(104,84,62))
   d.rectangle((x*C+2,y*C,x*C+C-3,y*C+C-1),fill=(126,102,74))
   for i in range(6):
    py=y*C+2+i*5; d.line((x*C+2,py,x*C+C-3,py),fill=(96,76,56),width=1)
  elif t=='D':
   d.rectangle((x*C,y*C,x*C+C-1,y*C+C-1),fill=(96,98,96))
   brick_w=10
   for row in range(4):
    by=y*C+row*8
    d.line((x*C,by,x*C+C,by),fill=(78,80,80),width=1)
    for bx in range(x*C+((row%2)*5),x*C+C,brick_w):
     d.line((bx,by,bx,min(by+8,y*C+C)),fill=(78,80,80),width=1)
   d.line((x*C,y*C,x*C+C,y*C),fill=(132,132,124),width=1)

def spr(cells,x,y,w,h,sh=True):
 t=raw.crop((cells[0]*16,cells[1]*16,(cells[0]+w)*16,(cells[1]+h)*16))
 if sh:
  sh_=Image.new('RGBA',(t.width+14,t.height+12),(0,0,0,0));sd=ImageDraw.Draw(sh_)
  sd.ellipse((4,t.height-4,t.width+8,t.height+5),fill=(30,50,36,58));im.paste(sh_,(int(x)-7,int(y)-3),sh_)
 im.paste(t,(int(x),int(y)),t)

# ---- tree wall (terrain '#') ----
for y in range(10):
 for x in range(18):
  if terrain[y][x]!='#': continue
  cx=x*C+16;cy=y*C+20
  r=random.random()
  if r<.40: spr((4,0),cx-8,cy-22,1,2)
  elif r<.60: spr((3,0),cx-8,cy-22,1,2)
  elif r<.90: spr((6,0),cx-22,cy-28,3,3)
  else: spr((4,1),cx-8,cy-24,1,2)
  if random.random()<.34: spr((5,1),cx-11,cy+3,2,1,sh=False)
  if random.random()<.2: spr((4,0),cx+8,cy-12,1,2,sh=False)
# ---- scrub (terrain 'f') ----
for y in range(10):
 for x in range(18):
  if terrain[y][x]!='f': continue
  cx=x*C+16;cy=y*C+18
  r=random.random()
  if r<.45:           # low shrub cluster
   spr((5,1),cx-12,cy-4,2,1,sh=False);spr((5,1),cx+2,cy+4,2,1,sh=False)
   spr((5,1),cx-5,cy+10,2,1,sh=False)
  elif r<.7:          # lone fir for eye-breaks
   spr((4,0),cx-8,cy-22,1,2)
  elif r<.9:          # leafy bush with shadow
   spr((6,0),cx-14,cy-20,2,2)
  else:
   spr((3,0),cx-8,cy-22,1,2)
# ---- meadow dressing on open cells ----
open_cells=[(x,y) for y in range(10) for x in range(18) if terrain[y][x]=='.']
# keep the levy camp, the bridge lane and the castle yard clear of clutter
busy=lambda c: (c[0]<=5 and c[1]>=5) or (c[1] in (4,5) and 6<=c[0]<=12) or c[0]>=11
cand=[c for c in open_cells if not busy(c)]
for (x,y) in random.sample(cand, min(11,len(cand))):
 spr((5,1),x*C+3,y*C+14,2,1,sh=False)
for (x,y) in random.sample(cand, min(11,len(cand))):
 spr((2,0),x*C+9,y*C+9,1,1,sh=False)
for (x,y) in [(14,2),(3,6),(15,5),(2,3),(13,8)]:
 spr((5,2),x*C+9,y*C+11,1,1,sh=False)
for (x,y) in [(6,5),(12,7),(3,4),(15,7)]:
 spr((7,3),x*C+9,y*C+13,1,1,sh=False)

# ---- CC0 camp props from the user's 2d-assets collection ----
def prop(name,h):
 p=A/'props'/name
 if not p.exists(): return None
 src=Image.open(p).convert('RGBA');r=h/src.height
 src=src.resize((max(1,int(src.width*r)),h),Image.Resampling.LANCZOS)
 base=[c for n,c in raw.convert('RGB').getcolors(300000)]
 out=Image.new('RGBA',src.size,(0,0,0,0))
 for yy in range(src.height):
  for xx in range(src.width):
   r_,g_,b_,a_=src.getpixel((xx,yy))
   if a_<40: continue
   best=min(base,key=lambda p:(p[0]-r_)**2+(p[1]-g_)**2+(p[2]-b_)**2)
   out.putpixel((xx,yy),(*best,a_))
 return out
def stamp(s_,px,py):
 if not s_: return
 sh_=Image.new('RGBA',(s_.width+18,s_.height+14),(0,0,0,0));sd=ImageDraw.Draw(sh_)
 sd.ellipse((7,s_.height-2,s_.width+10,s_.height+10),fill=(30,48,34,72));im.paste(sh_,(int(px)-9,int(py)-4),sh_)
 im.paste(s_,(int(px),int(py)),s_)
stamp(prop('bandit-tent.png',46),int(13.0*C),int(1.3*C))
stamp(prop('bandit-tent-blue.png',40),int(15.1*C),int(2.2*C))
stamp(prop('bandit-wagon.png',38),int(15.0*C),int(5.7*C))
stamp(prop('bandit-barrel.png',18),int(12.6*C),int(2.3*C))
stamp(prop('bandit-barrel.png',16),int(11.4*C),int(5.7*C))
# campfire on the castle yard
cfx,cfy=int(14.2*C),int(4.2*C)
d.ellipse((cfx-12,cfy-6,cfx+12,cfy+6),fill=(104,94,74))
for a in range(9):
 ang=a/9*math.tau+0.2
 d.ellipse((cfx+math.cos(ang)*12-2,cfy+math.sin(ang)*6-2,cfx+math.cos(ang)*12+2,cfy+math.sin(ang)*6+2),fill=(182,172,140))
d.rectangle((cfx-6,cfy-2,cfx+6,cfy+1),fill=(96,72,52))
d.rectangle((cfx-5,cfy-3,cfx+5,cfy-2),fill=(132,98,66))
d.polygon([(cfx-4,cfy-3),(cfx,cfy-14),(cfx+4,cfy-3)],fill=(196,126,54))
d.polygon([(cfx-2,cfy-4),(cfx,cfy-9),(cfx+2,cfy-4)],fill=(236,196,108))
im.save(A/'plains-map.png')
im.resize((1152,640),Image.Resampling.NEAREST).save(A/'references/plains-map-preview.png')
(A/'terrain.json').write_text(json.dumps(terrain))
print('Map:','\n'.join(terrain))
# Original, vector-illustrated character busts: no external character artwork.
characters={
 # 촉한 (아군)
 'liubei':dict(hair='#4a4038',hairlight='#7c6d5c',skin='#e0bf98',shadow='#b8916f',cloak='#2f5a45',coat='#7d9a76',accent='#d8c076',eyes='#4f6046',style='lord'),
 'guanyu':dict(hair='#3c3a36',hairlight='#6b665c',skin='#cf9a76',shadow='#a56a4c',cloak='#33584a',coat='#6d8a6a',accent='#c8ab63',eyes='#4b4436',style='beard'),
 'zhangfei':dict(hair='#2f2b28',hairlight='#575049',skin='#c08a62',shadow='#8f5d3f',cloak='#4a3b2f',coat='#7c6a4e',accent='#b99a5c',eyes='#463a2c',style='beard'),
 # 아군 NPC
 'yuyan':dict(hair='#b9b3a4',hairlight='#e3ddcb',skin='#dcc3a4',shadow='#b79b82',cloak='#4a4a5e',coat='#9a99a2',accent='#cdbd8b',eyes='#5f5b4c',style='elder'),
     # 아군 지원
 'luzhi':dict(hair='#b9b3a4',hairlight='#e3ddcb',skin='#dcc3a4',shadow='#b79b82',cloak='#384a5c',coat='#7e8fa2',accent='#d8cd9a',eyes='#545648',style='elder'),
 'gongsun':dict(hair='#3d3a34',hairlight='#6d675c',skin='#d8b48e',shadow='#ac8462',cloak='#4d5666',coat='#98a3b0',accent='#dfe2e0',eyes='#4c4f45',style='elder'),
 # 광종성 황건적 본대
 'jiao':dict(hair='#4a4034',hairlight='#7a6c56',skin='#cfae86',shadow='#a17c5c',cloak='#6f5f3c',coat='#a3946a',accent='#dcc07a',eyes='#5c5138',style='mage'),
 'bao':dict(hair='#43382c',hairlight='#73614a',skin='#c69c74',shadow='#976f50',cloak='#6b5334',coat='#95825c',accent='#c8ae6e',eyes='#514530',style='beard'),
 'liang':dict(hair='#3f352b',hairlight='#6d5c47',skin='#c39a73',shadow='#946c4e',cloak='#674f33',coat='#8f7d58',accent='#c3a96a',eyes='#4f4430',style='boss'),
 'elite':dict(hair='#453729',hairlight='#74604a',skin='#b78c66',shadow='#8d6549',cloak='#6e4a2c',coat='#9c8358',accent='#d9b862',eyes='#54452f',style='short'),
  }
for name,c in characters.items():
 turban='';lordcap='';elderbeard=''
 h,hl,sk,ss,cl,co,ac,ey=[c[k] for k in ['hair','hairlight','skin','shadow','cloak','coat','accent','eyes']]
 style=c['style'];female=style in ('long','cleric','elder');jaw='M83 77 Q84 55 120 54 Q156 55 158 82 L152 124 Q143 147 122 155 Q101 147 89 129Z' if female else 'M81 80 Q83 54 119 53 Q155 53 160 83 L154 126 L140 147 L119 157 L97 143 L84 125Z'
 backhair=''
 if style in ('long','mage','cleric'):backhair=f'<path d="M77 91 Q66 44 115 34 Q167 29 171 87 L183 198 Q139 211 72 194Z" fill="{h}" stroke="#293331" stroke-width="3"/><path d="M159 92 Q168 140 161 186" fill="none" stroke="{hl}" stroke-opacity=".5" stroke-width="4"/>'
 if name=='jiao':
  backhair=f'<path d="M79 92 Q72 46 116 38 Q160 32 163 88 L166 130 Q150 118 145 92 Q128 74 96 84 L85 116Z" fill="{h}" stroke="#293331" stroke-width="3"/>'
 if style=='long':backhair+=f'<path d="M159 71 Q194 68 183 115 Q175 144 190 161 Q164 149 167 121Z" fill="{h}" stroke="#293331" stroke-width="3"/>'
 if name.startswith(('bandit','zheng','deng','jiao','bao','liang','elite')):
  turban=f'<path d="M74 84 Q86 40 120 38 Q157 39 168 82 L164 96 Q120 78 78 96Z" fill="#d8bb62" stroke="#7d6631" stroke-width="3"/><path d="M84 74 Q118 52 158 74" fill="none" stroke="#f0dda0" stroke-width="2" opacity=".6"/>'
 if style=='lord':
  lordcap=f'<path d="M86 62 Q94 34 120 33 Q147 34 156 62 L150 74 Q120 62 92 74Z" fill="{ac}" stroke="#6f6438" stroke-width="3"/><path d="M120 33 L120 21" stroke="#6f6438" stroke-width="3"/><circle cx="120" cy="20" r="3.4" fill="#e7d59a"/>'
 if name=='liang':
  lordcap=f'<path d="M84 60 Q98 30 120 30 Q143 30 156 60 L150 74 Q120 60 90 74Z" fill="#d3b76a" stroke="#7a6531" stroke-width="3"/><path d="M103 34 Q96 18 84 14 M137 34 Q144 18 156 14" fill="none" stroke="#d3b76a" stroke-width="3" stroke-linecap="round"/>'
 if name=='gongsun':
  lordcap=f'<path d="M62 44 Q84 52 120 52 Q156 52 178 44 L172 62 Q120 76 68 62Z" fill="#e8e6dc" stroke="#9aa0a4" stroke-width="2.5"/><path d="M120 52 L120 84" stroke="#9aa0a4" stroke-width="2"/>'
 if style=='elder' and name=='luzhi':
  elderbeard=f'<path d="M90 116 Q120 128 150 115 L152 150 Q136 182 120 190 Q104 181 88 150Z" fill="#d6d0bd" stroke="#8d8874" stroke-width="2"/>'
 hairpath={
  'lord':'M83 96 L76 70 L94 62 L96 44 L118 52 L133 38 L146 52 L164 50 L163 70 L172 80 L158 92 L152 112 L143 90 L137 70 L120 84 L111 66 L97 88 L88 106Z',
  'elder':'M80 100 L76 76 Q84 52 118 48 Q154 49 162 78 L158 104 L148 88 L142 70 Q122 80 92 82 L88 104Z',
  'short':'M78 98 L72 72 L84 76 L80 56 L99 60 L102 40 L116 49 L131 34 L139 49 L157 44 L157 60 L171 66 L160 84 L155 111 L145 90 L144 72 L129 83 L132 62 L111 83 L113 66 L93 90 L88 109Z',
  'beard':'M79 100 L74 74 L82 57 L101 45 L126 44 L151 54 L163 74 L158 106 L147 86 L142 68 L112 73 L94 67 L91 97Z',
  'long':'M78 101 Q69 65 92 46 Q111 31 137 44 Q168 45 164 88 L156 116 L147 92 L141 66 Q122 84 90 84 L85 110Z',
  'mage':'M78 106 Q64 72 90 46 Q118 28 145 44 Q171 55 164 94 L153 119 L147 74 L133 93 L133 66 L117 91 L117 68 L95 100 L92 80 L88 115Z',
  'hood':'M79 106 L76 77 Q79 49 118 47 Q155 45 164 78 L158 109 L149 89 L145 70 L122 80 L111 70 L91 94 L87 112Z',
  'cleric':'M79 100 Q68 61 98 44 Q128 29 154 51 Q166 65 160 103 L151 112 L145 71 Q136 83 119 87 L121 65 L96 87 L90 111Z',
  'boss':'M74 111 L68 84 L80 56 L101 42 L139 41 L159 53 L171 77 L165 117 L150 99 L144 67 L125 79 L128 58 L93 85 L87 117Z'}[style]
 beard=f'<path d="M87 113 L98 126 L108 123 L120 127 L133 123 L148 114 L150 133 L138 157 L122 169 L103 155 L90 137Z" fill="{h}"/><path d="M105 136 Q119 143 134 136" fill="none" stroke="{hl}" stroke-width="1.5"/>' if style in ('beard','boss') else ''
 if name=='guanyu':
  beard=f'<path d="M90 112 L101 124 L110 122 L120 126 L132 122 L146 113 L149 138 L142 166 L126 196 L112 196 L100 170 L92 140Z" fill="{h}" stroke="#2f2b26" stroke-width="2"/><path d="M114 140 Q124 150 138 142" fill="none" stroke="{hl}" stroke-width="1.6"/>'
 hood=f'<path d="M67 164 Q49 101 71 61 Q112 5 163 51 Q197 88 174 166 L155 139 Q175 70 139 52 Q102 33 78 76 Q69 110 91 144Z" fill="{cl}" stroke="#293b31" stroke-width="4"/><path d="M70 136 Q50 91 81 57" fill="none" stroke="#94a37c" stroke-width="3" opacity=".5"/>' if style=='hood' else ''
 scar='<path d="M143 94 L132 122" stroke="#865447" stroke-width="2.2"/>' if style=='boss' else ''
 jewel='<path d="M118 192 L124 202 L118 213 L112 202Z" fill="#a9cfbe" stroke="#cabc83" stroke-width="2"/>' if style in ('mage','cleric') else f'<circle cx="91" cy="191" r="6" fill="{ac}"/><path d="M86 190 L96 190 M91 186 L91 196" stroke="#706746"/>'
 armor=f'<path d="M58 194 L89 181 L116 215 L143 182 L178 199 L165 263 L77 263Z" fill="url(#armor)" stroke="#36433f" stroke-width="3"/><path d="M89 194 L116 226 L144 194 M116 227 L116 270" fill="none" stroke="{ac}" stroke-width="2" opacity=".8"/><path d="M35 207 L67 183 L86 213 L64 241 L29 230Z M163 192 L191 208 L207 234 L173 242 L151 214Z" fill="{co}" stroke="#3b4845" stroke-width="3"/>'
 if style in ('mage','cleric','hood'):armor=f'<path d="M62 191 L92 180 L119 218 L147 179 L178 193 L195 280 L42 280Z" fill="url(#armor)" stroke="#38463f" stroke-width="3"/><path d="M85 186 L117 227 L150 184 M117 227 L117 280" fill="none" stroke="{ac}" stroke-width="3"/>'
 svg=f'''<svg xmlns="http://www.w3.org/2000/svg" width="240" height="280" viewBox="0 0 240 280"><defs>
 <linearGradient id="cape" x1="0" y1="0" x2="1" y2="1"><stop stop-color="{cl}"/><stop offset="1" stop-color="#263b37"/></linearGradient>
 <linearGradient id="armor" x1="0" y1="0" x2="1" y2="1"><stop stop-color="{co}"/><stop offset="1" stop-color="{cl}"/></linearGradient>
 <linearGradient id="face" x1="0" y1="0" x2="1" y2="1"><stop stop-color="{sk}"/><stop offset=".55" stop-color="{sk}"/><stop offset="1" stop-color="{ss}"/></linearGradient>
 </defs>
 {backhair}
 <path d="M20 280 L30 212 Q48 179 93 170 L147 170 Q192 181 209 218 L223 280Z" fill="url(#cape)" stroke="#283a36" stroke-width="4"/>
 <path d="M103 136 L101 175 L120 197 L143 173 L138 136Z" fill="{ss}" stroke="#4b4c3e" stroke-width="2"/>
 <path d="M107 148 L107 172 L122 183 L137 170 L134 143Z" fill="{sk}"/>
 {armor}
 <path d="M79 94 Q66 85 73 111 Q79 123 87 119 M158 94 Q172 89 164 114 L155 123" fill="{ss}" stroke="#5c5c4a" stroke-width="2"/>
 <path d="{jaw}" fill="url(#face)" stroke="#525445" stroke-width="2.5"/>
 <path d="M84 102 L94 123 L111 133 L118 153 L98 140 L87 125Z" fill="{ss}" opacity=".45"/>
 <path d="M93 102 Q102 95 112 101 M131 101 Q143 95 151 102" fill="none" stroke="{h}" stroke-width="3"/>
 <path d="M94 109 Q102 103 111 108 Q102 113 94 109 M132 108 Q141 102 150 108 Q141 114 132 108" fill="#ede3ca"/>
 <ellipse cx="103" cy="108" rx="3" ry="3.6" fill="{ey}"/><ellipse cx="140" cy="108" rx="3" ry="3.6" fill="{ey}"/>
 <circle cx="104" cy="107" r=".9" fill="#fff0cc"/><circle cx="141" cy="107" r=".9" fill="#fff0cc"/>
 <path d="M121 106 L118 123 L125 124" fill="none" stroke="{ss}" stroke-width="2" stroke-linecap="round"/>
 <path d="M110 136 Q120 139 132 134" fill="none" stroke="#8e6a58" stroke-width="2" stroke-linecap="round"/>
 {beard}{elderbeard}{scar}
 <path d="{hairpath}" fill="{h}" stroke="#323d35" stroke-width="2.5" stroke-linejoin="round"/>
 {turban}{lordcap}
 <path d="M88 73 Q105 51 126 51 M99 65 Q122 48 142 54 M141 60 L152 76" fill="none" stroke="{hl}" stroke-width="3" opacity=".65" stroke-linecap="round"/>
 {hood}
 <path d="M89 163 Q113 179 146 163 L153 183 L125 201 L92 187 L80 180Z" fill="{ac}" stroke="#6e6d4f" stroke-width="2"/>
 <path d="M92 178 L126 193 L145 179" fill="none" stroke="#eee0af" opacity=".36" stroke-width="2"/>
 {jewel}
 <path d="M44 235 L55 276 M193 238 L183 277" stroke="#162c28" stroke-opacity=".4" stroke-width="4"/>
 </svg>'''
 (A/'portraits'/f'{name}.svg').write_text(svg)
print('Created map, terrain and', len(characters), 'original character portraits.')
