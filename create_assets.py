from PIL import Image, ImageDraw, ImageFilter
from pathlib import Path
import random, json, math
random.seed(12)
A=Path('/home/user/assets')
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
def tile(x,y):return raw.crop((x*16,y*16,x*16+16,y*16+16))
# A low-contrast recolor of Demetrius's CC0 water tile from the same GitHub collection.
waterraw=Image.open(A/'references/oga-16x16-tileset-water-grass-and-sand_voda_pesok_trava_revision_2.png').convert('RGB').crop((0,0,16,16))
water=Image.new('RGB',(16,16));wp=water.load()
for y in range(16):
 for x in range(16):
  r,g,b=waterraw.getpixel((x,y));v=(r+g+b)/3;f=(v-130)/125
  wp[x,y]=(int(54+f*13),int(100+f*17),int(113+f*16))
water.save(A/'tiles/sea.png')
W,H=576,320;ox=64
im=Image.new('RGB',(W,H))
for y in range(0,H,16):
 for x in range(0,W,16): im.paste(water,(x,y))
land=Image.new('L',(W,H),0);ld=ImageDraw.Draw(land)
coast=[(ox+175,0),(ox+169,22),(ox+154,40),(ox+151,63),(ox+137,81),(ox+140,101),(ox+122,121),(ox+116,142),(ox+97,163),(ox+82,187),(ox+81,208),(ox+91,230),(ox+108,251),(ox+129,271),(ox+161,290),(ox+203,300),(ox+237,320),(ox+392,320),(ox+421,302),(ox+454,298),(ox+481,278),(ox+512,263),(ox+512,0)]
ld.polygon(coast,fill=255)
# Pixel-rounded sand and sea foam contour.
wide=land.filter(ImageFilter.MaxFilter(17));foam=land.filter(ImageFilter.MaxFilter(23));foam.paste(0,(0,0),wide)
foamLayer=Image.new('RGB',(W,H),(108,155,151));im.paste(foamLayer,(0,0),foam.point(lambda p:int(p*.66)))
beach=Image.new('RGB',(W,H),(190,171,122));im.paste(beach,(0,0),wide)
shore=ImageDraw.Draw(im)
# Little grain in the sandy rim.
for i in range(1700):
 x=random.randrange(W);y=random.randrange(H)
 if wide.getpixel((x,y)) and not land.getpixel((x,y)):
  shore.point((x,y),fill=random.choice(['#b2a575','#d1bb87','#bda975']))
grass=Image.new('RGB',(W,H),(139,162,105))
for y in range(0,H,16):
 for x in range(0,W,16):
  r=random.random();t=tile(1,0) if r<.52 else tile(0,0)
  grass.paste(t,(x,y),t)
im.paste(grass,(0,0),land)
d=ImageDraw.Draw(im)
# Light irregular patches stop the grass from looking like a checkerboard.
for i in range(115):
 x=random.randrange(ox+95,W);y=random.randrange(H)
 if land.getpixel((x,y)):
  d.rectangle((x,y,x+random.choice([1,2]),y+1),fill=random.choice(['#8fa96d','#849f65','#92a96e']))

def put(tx,ty,x,y):
 t=tile(tx,ty);im.paste(t,(ox+int(x*16),int(y*16)),t)
def sprite(sx,sy,sw,sh,x,y):
 t=raw.crop((sx*16,sy*16,(sx+sw)*16,(sy+sh)*16));im.paste(t,(ox+int(x*16),int(y*16)),t)
def pixel_shadow(x,y,w,h):
 ov=Image.new('RGBA',im.size);od=ImageDraw.Draw(ov);od.ellipse((ox+x,y,ox+x+w,y+h),fill=(36,53,39,53));im.paste(ov,(0,0),ov)
# Roads: make a narrow, organic dirt road with stone flecks to the kingdom gate.
road=[(ox+144,247),(ox+188,247),(ox+216,228),(ox+258,230),(ox+276,207),(ox+276,177),(ox+325,173),(ox+353,151),(ox+388,151),(ox+424,133),(ox+424,112)]
d=ImageDraw.Draw(im);d.line(road,fill='#aa996a',width=14,joint='curve');d.line(road,fill='#c4ad7a',width=10,joint='curve')
for x,y in road:
 d.ellipse((x-6,y-6,x+6,y+6),fill='#c4ad7a')
for i in range(160):
 j=random.randrange(len(road)-1);a,b=road[j],road[j+1];t=random.random();x=int(a[0]+(b[0]-a[0])*t+random.randrange(-4,5));y=int(a[1]+(b[1]-a[1])*t+random.randrange(-4,5));d.rectangle((x,y,x+2,y+1),fill=random.choice(['#b6a371','#d1b785','#b8a778']))
# The kingdom's interior paving.
d.rectangle((ox+352,3,ox+511,112),fill='#929d85')
for yy in range(1,7):
 for xx in range(22,32):
  if (xx+yy)%3==0:put(7,3,xx,yy)
# Outer northern wall.
for x in range(22,32): put(1,8,x,0)
for y in range(1,6):
 put(3,8,22,y);put(6,8,31,y)
# The red-roofed royal hall.
for yy in range(2):
 for xx in range(4): put(([4,5,5,6][xx]),4+yy,25+xx,1+yy)
for xx in range(4):put([4,5,5,7][xx],6,25+xx,3)
for xx in range(4):put([4,5,6,7][xx],7,25+xx,4)
# Front curtain wall, tall enough to be a landmark.
for xx in range(22,32):
 put(1,8,xx,5);put(1,9,xx,6);put(1,10,xx,7)
# Battlement corner towers.
for bx in (22,29):
 for yy in range(3):
  for xx in range(3): put(xx,8+yy,bx+xx,yy)
 for yy in range(3):
  for xx in range(3): put(xx,8+yy,bx+xx,5+yy)
 put(5,10,bx+1,1);put(5,10,bx+1,6)
# Two-wide open gate.
put(3,9,26,6);put(4,9,27,6);put(3,10,26,7);put(4,10,27,7)
# Hand-finished flags and blue-gold kingdom banners.
d=ImageDraw.Draw(im)
for x,y in [(ox+367,0),(ox+479,0),(ox+383,92),(ox+479,92)]:
 d.rectangle((x,y,x+1,y+19),fill='#d9c08a')
 d.polygon([(x+2,y+1),(x+13,y+1),(x+10,y+6),(x+2,y+7)],fill='#345e67');d.line((x+3,y+2,x+10,y+2),fill='#d5bf85')
for x in (ox+405,ox+454):
 d.rectangle((x,89,x+6,102),fill='#335c64');d.polygon([(x,102),(x+6,102),(x+3,107)],fill='#335c64');d.line((x+1,92,x+5,92),fill='#d8bf80')
# Small coastal village outside the walls.
def house(x,y,red=False):
 pixel_shadow(x*16-2,(y+3)*16-2,54,9)
 for row in range(2):
  for col in range(3):put((4 if red else 0)+col,4+row,x+col,y+row)
 for col in range(3):put([4,5,7][col] if red else [0,1,3][col],6,x+col,y+2)
 for col in range(3):put([4,5,7][col] if red else [0,1,3][col],7,x+col,y+3)
house(18,2,False);house(27,10,True);house(21,11,False)
# Garden enclosure, well, crates, fences.
for xx in range(19,23):put(9,6,xx,8)
put(8,6,18,8);put(10,6,23,8)
put(8,8,24,9);put(10,8,25,10);put(11,8,28,14);put(11,3,21,6)
for x,y in [(18,7),(20,7),(22,7)]: put(4,2,x,y)
# Forest clusters, made from the real Tiny Town trees.
# Each cluster mixes large-canopy trees, small trees, and bushes in depth order.
trees=[(9,0),(10,0),(11,0),(13,0),(14,0),(15,1),(11,2),(12,2),(14,3),(16,1),(17,0),
 (12,7),(13,7),(14,7),(13,9),(15,8),(11,10),(12,11),(14,11),(16,9),(15,12),
 (18,14),(19,14),(20,15),(19,16),(18,17),(21,16),(20,18),(22,18),
 (29,15),(30,14),(31,14),(30,16),(29,17),(31,18),
 (8,17),(10,18),(12,18),(14,19),(15,18),(17,19)]
for x,y in sorted(trees,key=lambda p:p[1]):
 px=ox+x*16;py=y*16
 if 0<=px<W and 0<=py<H and land.getpixel((min(W-1,px+8),min(H-1,py+10))):
  if (x+y)%4==0:
   pixel_shadow(x*16-1,y*16+17,24,7);sprite(6,0,3,3,x-.8,y-1)
  else:
   pixel_shadow(x*16-2,y*16+21,24,7);put(4,0,x,y);put(4,1,x,y+1)
  if (x+y)%3==0:put(4,2,x-.5,y+1.6)
# Flowered meadows, little stones and mushrooms.
for x,y in [(8,5),(9,9),(10,12),(16,14),(17,6),(24,16),(26,16),(27,8),(13,16),(24,4),(6,12)]:
 px=ox+x*16;py=y*16
 if 0<=py<H and land.getpixel((px+8,py+8)):put(2,0,x,y)
for x,y in [(12,6),(16,12),(17,3),(28,17)]:put(5,2,x,y)
# A weathered jetty in the western cove.
d=ImageDraw.Draw(im)
for y in range(245,258,4):
 d.rectangle((ox+50,y,ox+99,y+2),fill='#917a54');d.line((ox+50,y,ox+99,y),fill='#b19868')
for x in (ox+52,ox+96):
 for y in (244,256):d.rectangle((x,y,x+2,y+3),fill='#5a6351')
# A tiny sailboat, a bespoke accent (not a downloaded sprite).
bx,by=ox+33,232
d.polygon([(bx-13,by),(bx+13,by),(bx+8,by+5),(bx-7,by+5)],fill='#b89969');d.line((bx-11,by+1,bx+11,by+1),fill='#e0c58e',width=1)
d.line((bx,by-24,bx,by),fill='#bda776',width=2);d.polygon([(bx-2,by-23),(bx-2,by-3),(bx-14,by-4)],fill='#d9d3ac');d.polygon([(bx+2,by-22),(bx+11,by-5),(bx+2,by-5)],fill='#b2bea2')
# A few quiet sea rocks and wavelets.
for x,y in [(90,92),(164,43),(140,158),(118,285),(509,311),(545,301)]:
 d.line((x-6,y+3,x+8,y+3),fill='#699190');d.polygon([(x-4,y),(x-2,y-4),(x+3,y-5),(x+6,y+1)],fill='#6d8983');d.line((x-1,y-4,x+3,y-3),fill='#99aca1')
im.save(A/'coastal-map.png')
im.resize((1152,640),Image.Resampling.NEAREST).save(A/'references/coastal-map-preview.png')
# Terrain is derived from the rendered geography, then explicitly marked for tactical rules.
rows=[]
for y in range(10):
 row=[]
 for x in range(18):row.append('.' if land.getpixel((x*32+16,y*32+16)) else 'w')
 rows.append(row)
for x,y in [(8,0),(9,0),(7,1),(8,1),(9,1),(8,2),(8,4),(8,5),(9,4),(9,5),(8,6),(11,7),(12,7),(11,8),(12,8),(16,7),(17,7),(16,8),(8,9),(10,9)]:
 if rows[y][x]!='w':rows[y][x]='f'
for y in range(4):
 for x in range(13,18):rows[y][x]='#' if x in (13,17) or y in (0,3) else 'C'
rows[3][15]='K';rows[1][15]='#'
# Safe staging area and the tutorial's first route.
for x,y in [(6,7),(5,7),(7,8),(6,8),(7,7),(6,6),(9,7),(10,7),(12,5),(15,5),(15,4)]:
 rows[y][x]='.'
terrain=[''.join(r) for r in rows]
(A/'terrain.json').write_text(json.dumps(terrain))
print('Map:', '\n'.join(terrain))

# Original, vector-illustrated character busts: no external character artwork.
characters={
 'aren':dict(hair='#aea998',hairlight='#d4c9ae',skin='#ddba96',shadow='#b48872',cloak='#374f60',coat='#849297',accent='#d4b26b',eyes='#5a694f',style='short'),
 'bram':dict(hair='#674e3c',hairlight='#98785a',skin='#bf9575',shadow='#926e56',cloak='#364c44',coat='#82908c',accent='#b7aa7f',eyes='#534a35',style='beard'),
 'sera':dict(hair='#a65f3d',hairlight='#d18c55',skin='#e2bd9c',shadow='#bb8e75',cloak='#6a7357',coat='#c4bf9c',accent='#c8a266',eyes='#69744a',style='long'),
 'iris':dict(hair='#454054',hairlight='#777087',skin='#d9bbaa',shadow='#b18e8c',cloak='#4e4666',coat='#6a647b',accent='#c2ad83',eyes='#786189',style='mage'),
 'fin':dict(hair='#bcaa70',hairlight='#e1cc91',skin='#d6bb95',shadow='#ae9273',cloak='#455d46',coat='#7b8a5b',accent='#c6b273',eyes='#536d53',style='hood'),
 'elian':dict(hair='#d8d1b7',hairlight='#f0e6cd',skin='#e4c8a6',shadow='#bba48c',cloak='#628a83',coat='#d3ceab',accent='#c0a35f',eyes='#5d8580',style='cleric'),
 'enemy':dict(hair='#564636',hairlight='#7c6350',skin='#b58c6b',shadow='#92654e',cloak='#77473c',coat='#645f50',accent='#b18b62',eyes='#514738',style='beard'),
 'boss':dict(hair='#49453c',hairlight='#716a56',skin='#c09b7a',shadow='#926d58',cloak='#824a3e',coat='#6b7269',accent='#b4a16f',eyes='#64533a',style='boss'),
 'lumi':dict(hair='#c5c1d1',hairlight='#eeebef',skin='#ddc2b0',shadow='#b69b9a',cloak='#777895',coat='#c8c3d3',accent='#d5c49a',eyes='#7777a0',style='cleric')
}
for name,c in characters.items():
 h,hl,sk,ss,cl,co,ac,ey=[c[k] for k in ['hair','hairlight','skin','shadow','cloak','coat','accent','eyes']]
 style=c['style'];female=style in ('long','mage','cleric');jaw='M83 77 Q84 55 120 54 Q156 55 158 82 L152 124 Q143 147 122 155 Q101 147 89 129Z' if female else 'M81 80 Q83 54 119 53 Q155 53 160 83 L154 126 L140 147 L119 157 L97 143 L84 125Z'
 backhair=''
 if style in ('long','mage','cleric'):backhair=f'<path d="M77 91 Q66 44 115 34 Q167 29 171 87 L183 198 Q139 211 72 194Z" fill="{h}" stroke="#293331" stroke-width="3"/><path d="M159 92 Q168 140 161 186" fill="none" stroke="{hl}" stroke-opacity=".5" stroke-width="4"/>'
 if style=='long':backhair+=f'<path d="M159 71 Q194 68 183 115 Q175 144 190 161 Q164 149 167 121Z" fill="{h}" stroke="#293331" stroke-width="3"/>'
 hairpath={
  'short':'M78 98 L72 72 L84 76 L80 56 L99 60 L102 40 L116 49 L131 34 L139 49 L157 44 L157 60 L171 66 L160 84 L155 111 L145 90 L144 72 L129 83 L132 62 L111 83 L113 66 L93 90 L88 109Z',
  'beard':'M79 100 L74 74 L82 57 L101 45 L126 44 L151 54 L163 74 L158 106 L147 86 L142 68 L112 73 L94 67 L91 97Z',
  'long':'M78 101 Q69 65 92 46 Q111 31 137 44 Q168 45 164 88 L156 116 L147 92 L141 66 Q122 84 90 84 L85 110Z',
  'mage':'M78 106 Q64 72 90 46 Q118 28 145 44 Q171 55 164 94 L153 119 L147 74 L133 93 L133 66 L117 91 L117 68 L95 100 L92 80 L88 115Z',
  'hood':'M79 106 L76 77 Q79 49 118 47 Q155 45 164 78 L158 109 L149 89 L145 70 L122 80 L111 70 L91 94 L87 112Z',
  'cleric':'M79 100 Q68 61 98 44 Q128 29 154 51 Q166 65 160 103 L151 112 L145 71 Q136 83 119 87 L121 65 L96 87 L90 111Z',
  'boss':'M74 111 L68 84 L80 56 L101 42 L139 41 L159 53 L171 77 L165 117 L150 99 L144 67 L125 79 L128 58 L93 85 L87 117Z'}[style]
 beard=f'<path d="M87 113 L98 126 L108 123 L120 127 L133 123 L148 114 L150 133 L138 157 L122 169 L103 155 L90 137Z" fill="{h}"/><path d="M105 136 Q119 143 134 136" fill="none" stroke="{hl}" stroke-width="1.5"/>' if style in ('beard','boss') else ''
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
 {beard}{scar}
 <path d="{hairpath}" fill="{h}" stroke="#323d35" stroke-width="2.5" stroke-linejoin="round"/>
 <path d="M88 73 Q105 51 126 51 M99 65 Q122 48 142 54 M141 60 L152 76" fill="none" stroke="{hl}" stroke-width="3" opacity=".65" stroke-linecap="round"/>
 {hood}
 <path d="M89 163 Q113 179 146 163 L153 183 L125 201 L92 187 L80 180Z" fill="{ac}" stroke="#6e6d4f" stroke-width="2"/>
 <path d="M92 178 L126 193 L145 179" fill="none" stroke="#eee0af" opacity=".36" stroke-width="2"/>
 {jewel}
 <path d="M44 235 L55 276 M193 238 L183 277" stroke="#162c28" stroke-opacity=".4" stroke-width="4"/>
 </svg>'''
 (A/'portraits'/f'{name}.svg').write_text(svg)
print('Created map, terrain and 9 original character portraits.')
