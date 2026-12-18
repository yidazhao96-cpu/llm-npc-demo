from PIL import Image, ImageDraw
import json, math
d=json.load(open('tools/sprites.json')); SP=d['SPRITES']; PAL=d['PALETTE']
def rgb(c): return (int(c[1:3],16),int(c[3:5],16),int(c[5:7],16))
def draw_sprite(dr,name,x,y,size,mirror=False):
    g=SP.get(name)
    if not g: return
    gh=len(g); gw=len(g[0]); px=size/gw
    for gy in range(gh):
        for gx in range(gw):
            ch=g[gy][gw-1-gx if mirror else gx]
            if ch=='.': continue
            dr.rectangle([x-size/2+gx*px, y-size/2+gy*px, x-size/2+(gx+1)*px-1, y-size/2+(gy+1)*px-1], fill=rgb(PAL[ch]))

# ---- 精灵表 ----
SCALE=3; names=list(SP.keys()); cols=5; CELL=34*SCALE
rows=(len(names)+cols-1)//cols
img=Image.new('RGBA',(cols*(CELL+16)+16,rows*(CELL+30)+16),(32,30,28,255)); dr=ImageDraw.Draw(img)
for i,nm in enumerate(names):
    cx=16+(i%cols)*(CELL+16)+CELL//2; cy=16+(i//cols)*(CELL+30)+CELL//2
    draw_sprite(dr,nm,cx,cy,32*SCALE)
    dr.text((16+(i%cols)*(CELL+16), cy+CELL//2+2), nm, fill=(200,195,185))
img.save('sprite-sheet.png')

# ---- 游戏场景 mockup (768x480) ----
W,H=768,480; SCENE=Image.new('RGBA',(W,H)); sd=ImageDraw.Draw(SCENE)
# 天空渐变
for y in range(H):
    t=y/H
    if t<0.42: u=t/0.42; c=(int(40+40*u),int(78+62*u),int(110+66*u))
    else: u=(t-0.42)/0.58; c=(int(80+60*u),int(140+40*u),int(176+20*u))
    sd.line([(0,y),(W,y)], fill=c+(255,))
# 海 + 沙滩
sd.rectangle([0,0,W,150], fill=(46,95,128,255))
for i in range(3):
    wy=30+i*40
    sd.line([(0,wy),(W,wy)], fill=(79,143,176,255), width=2)
sd.rectangle([0,150,W,H], fill=(217,193,138,255))
for i in range(160):
    x=(i*137.5)%W; y=150+((i*89.3)%(H-150))
    sd.rectangle([x,y,x+1,y+1], fill=(194,167,110,255))
# 暗角
import numpy as np
arr=np.array(SCENE).astype(float)
for y in range(H):
    for x in range(0,W,1):
        dx=(x-W/2)/(W*0.72); dy=(y-H/2)/(H*0.72)
        k=min(1.0,(dx*dx+dy*dy))*0.34
        arr[y,x,:3]*=(1-k)
SCENE=Image.fromarray(arr.astype('uint8')); sd=ImageDraw.Draw(SCENE)
# 树/石/破船/物品/角色
draw_sprite(sd,'palm', 180, 150, 120)
draw_sprite(sd,'palm', 520, 175, 100)
draw_sprite(sd,'rock', 360, 300, 64)
draw_sprite(sd,'wreck', 420, 200, 96)
draw_sprite(sd,'coconut', 300, 330, 40)
draw_sprite(sd,'shell', 250, 390, 32)
draw_sprite(sd,'driftwood', 480, 360, 36)
draw_sprite(sd,'seaweed', 560, 330, 32)
draw_sprite(sd,'player_down', 330, 260, 52)
draw_sprite(sd,'npc_left', 410, 260, 52, mirror=False)
SCENE.save('scene-mockup.png')
print('saved sprite-sheet.png scene-mockup.png')
