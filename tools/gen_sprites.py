#!/usr/bin/env python3
# 精灵生成器：作者全部 sprite，渲染预览，并可写回 js/sprites.js
from PIL import Image, ImageDraw
import json

S = 32
PAL = {
  'k':(23,19,16),'w':(242,236,216),'s':(217,193,138),'e':(194,167,110),
  't':(109,74,42),'o':(168,120,74),'g':(79,138,58),'d':(46,92,44),
  'u':(46,95,128),'a':(79,143,176),'r':(158,59,50),'y':(224,168,58),
  'n':(138,138,154),'c':(206,148,110),'b':(84,110,150),
  'h':(180,120,70),   # 浅褐（头发/木）
  'q':(90,110,150),   # 深蓝（玩家衣服暗部）
  'm':(120,60,50),    # 深红（NPC 暗部）
  'p':(230,190,140),  # 浅肤色高光
  'v':(168,112,80),   # 暗肤色
}
def blank(): return [['.']*S for _ in range(S)]
def put(g,x,y,ch):
    x,y=int(x),int(y)
    if 0<=x<S and 0<=y<S: g[y][x]=ch
def outline(g, key='k'):
    new=[r[:] for r in g]
    for y in range(S):
        for x in range(S):
            if g[y][x]!='.': continue
            for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
                nx,ny=x+dx,y+dy
                if 0<=ny<S and 0<=nx<S and g[ny][nx] not in ('.','k'):
                    new[y][x]=key; break
    return new
def grid_rows(g): return [''.join(r) for r in g]

# ---------- 角色 ----------
def char(hair, cloth, pants, dir):
    g=blank()
    skin='c'; hi='p'
    # 头（14x12 圆角）
    for y in range(4,16):
        for x in range(9,23):
            if (x<11 and y<6) or (x>20 and y<6) or (y>14 and (x<10 or x>21)): continue
            put(g,x,y, skin)
    # 头发
    for y in range(2,8):
        for x in range(8,24):
            if y==2 and (x<11 or x>20): continue
            if y==3 and (x<9 or x>22): continue
            put(g,x,y, hair)
    # 刘海方向
    if dir=='down':
        for x in range(11,21): put(g,x,7, hair)
    elif dir in ('left','down_left'):
        for x in range(19,23):
            for y in range(7,13): put(g,x,y, hair)
    elif dir in ('up','up_left'):
        for x in range(11,21): put(g,x,7,hair)
        for y in range(7,12):
            for x in range(13,20): put(g,x,y,hair)
    # 脸/眼
    if dir=='down':
        for dx in (0,1):
            put(g,11+dx,9,'k'); put(g,11+dx,10,'k')
            put(g,18+dx,9,'k'); put(g,18+dx,10,'k')
        put(g,15,12,'m'); put(g,16,12,'m')
    elif dir=='left' or dir=='up_left':
        put(g,11,9,'k'); put(g,12,9,'k'); put(g,11,10,'k'); put(g,12,10,'k')
        put(g,9,12,'m')
    elif dir=='down_left':
        put(g,11,9,'k'); put(g,12,9,'k'); put(g,17,9,'k'); put(g,18,9,'k')
        put(g,11,10,'k'); put(g,12,10,'k'); put(g,17,10,'k'); put(g,18,10,'k')
        put(g,14,12,'m')
    # 身体
    for y in range(16,25):
        w=6 if y<23 else 5
        for x in range(16-w,16+w): put(g,x,y, cloth)
    # 手臂
    for y in range(17,23):
        put(g,9,y,cloth); put(g,10,y,cloth); put(g,21,y,cloth); put(g,22,y,cloth)
    # 手
    put(g,9,23,skin); put(g,22,23,skin)
    # 腿
    for y in range(25,30):
        put(g,13,y,pants); put(g,14,y,pants); put(g,17,y,pants); put(g,18,y,pants)
    # 脚
    for x in (13,14,17,18): put(g,x,29,'k')
    # 明暗：右半加暗部（按材质取各自的暗色，别把皮肤染成衣服色）
    shade = {'c':'v','p':'c','h':'t','k':'k','b':'q','r':'m'}
    for y in range(4,30):
        for x in range(18,32):
            if g[y][x] in shade: g[y][x] = shade[g[y][x]]
    return outline(g)

# ---------- 物品 ----------
def coconut():
    g=blank()
    for y in range(6,27):
        for x in range(5,27):
            d=((x-16)/11)**2+((y-16.5)/10.5)**2
            if d<=1: put(g,x,y,'o')
    for y in range(6,27):
        for x in range(5,27):
            d=((x-16)/11)**2+((y-16.5)/10.5)**2
            if 0.55<d<=1: put(g,x,y,'t')
    for x,y in [(12,11),(13,11),(12,12)]: put(g,x,y,'w')
    for (x,y) in [(18,10),(20,12),(18,14)]: put(g,x,y,'k')
    return outline(g)

def pebble():
    g=blank()
    for y in range(13,23):
        for x in range(9,23):
            d=((x-16)/6.5)**2+((y-18)/4.5)**2
            if d<=1: put(g,x,y,'n')
    for x,y in [(13,15),(14,15),(13,16)]: put(g,x,y,'w')
    for y in range(19,23):
        for x in range(10,22):
            d=((x-16)/6.5)**2+((y-18)/4.5)**2
            if d<=1: put(g,x,y,'k')
    return outline(g)

def shell():
    g=blank()
    import math
    # 扇形贝壳：底部铰点，向上展开
    for y in range(8,27):
        half = 9 - 8*(y-8)/19
        for x in range(int(16-half), int(16+half)+1):
            if 0<=x<S: put(g,x,y,'w')
    # 放射棱
    for i in range(5):
        ang = -1.05 + i*0.42
        for t in range(0,18):
            x = 16 + __import__('math').sin(ang)*t*0.55
            y = 26 - t*0.92
            put(g,x,y,'e')
    return outline(g)

def driftwood():
    g=blank()
    # 粗斜木棍
    for i in range(18):
        x=6+i; y=24-i
        put(g,x,y,'o'); put(g,x+1,y,'o'); put(g,x+1,y+1,'o')
    # 小分叉
    for i in range(6):
        put(g,x-2-i, y+1+i, 'o') if False else None
    for i in range(6):
        put(g,16+i,16-i,'o')
    # 木结
    put(g,10,20,'t'); put(g,11,19,'t')
    return outline(g)

def seaweed():
    g=blank()
    for k in range(3):
        x0=11+k*5
        for y in range(8,26):
            x=x0+int(3*__import__('math').sin(y*0.7+k))
            put(g,x,y,'g'); put(g,x+1,y,'d')
    return outline(g)

def rock():
    g=blank()
    for y in range(9,25):
        for x in range(5,27):
            d=((x-16)/11)**2+((y-17)/8)**2
            if d<=1: put(g,x,y,'n')
    for y in range(9,25):
        for x in range(5,27):
            d=((x-16)/11)**2+((y-17)/8)**2
            if 0.5<d<=1 or y>20: put(g,x,y,'k')
    for x,y in [(12,12),(13,12),(12,13),(14,13)]: put(g,x,y,'w')
    return outline(g)

def wreck():
    g=blank()
    import math
    # 半圆船体（底部圆，半埋在沙里）
    for y in range(16,29):
        for x in range(3,29):
            if ((x-16)/12.5)**2 + ((y-29)/11)**2 <= 1:
                put(g,x,y,'o')
    # 顶部断裂船板（锯齿黑边）
    for x in range(4,28,3):
        for y in range(13,17):
            if ((x-16)/12.5)**2 + ((y-29)/11)**2 <= 1:
                put(g,x,y,'k')
    # 下半加深
    for y in range(21,29):
        for x in range(3,29):
            if g[y][x]=='o': put(g,x,y,'t')
    # 木板横纹
    for y in (19,22,25):
        for x in range(4,28):
            if g[y][x] in ('o','t'): put(g,x,y,'h')
    # 斜断桅
    for i in range(14):
        put(g,20-int(i*0.3), 15-i, 't')
    # 横杆
    for i in range(7): put(g,14+i,7,'h')
    return outline(g)

sprites = {}
for d in ['down','up','left','up_left','down_left']:
    sprites[f'player_{d}'] = char('h','b','q',d)
    sprites[f'npc_{d}'] = char('k','r','t',d)
sprites['coconut']=coconut(); sprites['pebble']=pebble(); sprites['shell']=shell()
sprites['driftwood']=driftwood(); sprites['seaweed']=seaweed(); sprites['rock']=rock(); sprites['wreck']=wreck()

# 渲染预览
SCALE=3; names=list(sprites.keys()); cols=5
CELL=34*SCALE; rows=(len(names)+cols-1)//cols
img=Image.new('RGBA',(cols*(CELL+16)+16,rows*(CELL+30)+16),(32,30,28,255)); dr=ImageDraw.Draw(img)
for i,nm in enumerate(names):
    g=sprites[nm]; cx=16+(i%cols)*(CELL+16)+CELL//2; cy=16+(i//cols)*(CELL+30)+CELL//2
    w=S*SCALE; ox=cx-w//2; oy=cy-w//2
    for y,row in enumerate(g):
        for x,ch in enumerate(row):
            if ch=='.': continue
            dr.rectangle([ox+x*SCALE,oy+y*SCALE,ox+(x+1)*SCALE-1,oy+(y+1)*SCALE-1],fill=PAL[ch])
    dr.text((16+(i%cols)*(CELL+16), oy+w+2), nm, fill=(200,195,185))
img.save('sprite-sheet.png')
print('saved sprite-sheet.png')

# 写回 js/sprites.js 的 JSON 供后续生成（先存 json）
json.dump({k:grid_rows(v) for k,v in sprites.items()}, open('tools/gen-sprites.json','w'))
print('saved tools/gen-sprites.json')

# 椰树：沿用之前调好的 32×32 手工网格
PALM_GRID = [
    '...............g................',
    '........gg....ggg....gg.........',
    '.......gggg...ggg...gggg........',
    '........ggg...ggg...ggg.........',
    '........gggg..ggg...ggg.........',
    '...gg....ggggdggggdgggg...gg....',
    '...ggg...ggggdggggdggg...gggg...',
    '...gggg..dgggdgggddgggg.gggg....',
    '...ggggggdgggdgggdggggddgggg....',
    '....ggggggdggdggddgggddgggg.....',
    '.....gggggdggdggdgggddgggg......',
    '.....dgggggdggdgdggddgggggg.....',
    '......ddgggdggdddgdggggggg......',
    '.......ddgggdgdgggggggggg.......',
    '........ddggdg.ggggddddg........',
    '.......gggddggggggggggddd.......',
    '.....ggggggddgggggggggggddd.....',
    '.....ggggggggg.kok.gggggggd.....',
    '....gggggggddd.otogggggggggg....',
    '...gggggddd....kok...gggggggg...',
    '..gggggdd......ooo.....ggggggg..',
    '.ggggg.........kok.........gggg.',
    '.gggg..........ktk.........ggggg',
    '.ggg...........ktk...........ggg',
    '.g.............kok.............g',
    '...............kok..............',
    '...............ktk..............',
    '...............ktk..............',
    '................kok.............',
    '................kok.............',
    '...............kkkk.............',
    '..............kkkkkk............',
]
sprites['palm'] = [list(r) for r in PALM_GRID]

JS_FUNCS = '''
// 8 向 → 精灵名 + 是否镜像（侧向精灵按「脸朝右」绘制，左向需镜像）
const FACING_MAP = {
  down: ['down', false],
  up: ['up', false],
  left: ['left', false],
  right: ['left', true],
  'up-left': ['up_left', false],
  'up-right': ['up_left', true],
  'down-left': ['down_left', false],
  'down-right': ['down_left', true],
};

export function getCharacterSprite(prefix, facing) {
  const [dir, mirror] = FACING_MAP[facing] || FACING_MAP.down;
  return { name: `${prefix}_${dir}`, mirror };
}

// 居中绘制一个精灵，size 为渲染宽度（像素）；mirror=true 时水平镜像
export function drawSprite(ctx, name, x, y, size, mirror = false) {
  const grid = SPRITES[name];
  if (!grid) return false;
  const gh = grid.length;
  const gw = grid[0].length;
  const px = size / gw;
  for (let gy = 0; gy < gh; gy++) {
    const row = grid[gy];
    for (let gx = 0; gx < gw; gx++) {
      const sx = mirror ? gw - 1 - gx : gx;
      const ch = row[sx];
      if (ch === '.') continue;
      const color = PALETTE[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x - size / 2 + gx * px, y - size / 2 + gy * px, px + 0.6, px + 0.6);
    }
  }
  return true;
}

// 平铺绘制一个 tile 填满整个区域
export function drawTile(ctx, name, x, y, w, h, tileSize) {
  const grid = SPRITES[name];
  if (!grid) return false;
  const gh = grid.length;
  const gw = grid[0].length;
  for (let ty = 0; ty < Math.ceil(h / tileSize); ty++) {
    for (let tx = 0; tx < Math.ceil(w / tileSize); tx++) {
      drawSprite(ctx, name, x + tx * tileSize + tileSize / 2, y + ty * tileSize + tileSize / 2, tileSize);
    }
  }
  return true;
}
'''

def write_js():
    out = []
    out.append("// 像素 sprite：调色板 + 精灵网格 + 绘制函数。")
    out.append("// 本文件由 tools/gen_sprites.py 生成；改精灵请改生成器后重跑，不要手改这里。")
    out.append("")
    out.append("export const PALETTE = {")
    for k in PAL:
        r,g,b = PAL[k]
        out.append(f"  {k}: '#{r:02x}{g:02x}{b:02x}',")
    out.append("};")
    out.append("")
    out.append("export const SPRITES = {")
    for nm, grid in sprites.items():
        out.append(f"  {nm}: [")
        for row in grid_rows(grid):
            out.append(f"    '{row}',")
        out.append("  ],")
    out.append("};")
    out.append(JS_FUNCS)
    open('js/sprites.js', 'w').write("\n".join(out) + "\n")
    print('wrote js/sprites.js')

write_js()
