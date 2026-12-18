from PIL import Image, ImageDraw
import math
PALETTE = {'.':None,'k':(23,19,16),'w':(242,236,216),'s':(217,193,138),'e':(194,167,110),
 't':(109,74,42),'o':(168,120,74),'g':(79,138,58),'d':(46,92,44)}
def gen():
    S=32
    g=[['.']*S for _ in range(S)]
    def put(x,y,c):
        x,y=int(round(x)),int(round(y))
        if 0<=x<S and 0<=y<S: g[y][x]=c
    def bez(p0,p1,p2,n=60):
        return [((1-t)**2*p0[0]+2*(1-t)*t*p1[0]+t*t*p2[0],
                 (1-t)**2*p0[1]+2*(1-t)*t*p1[1]+t*t*p2[1]) for t in (i/n for i in range(n+1))]
    # 干净弯干：3 宽，环纹，底部不破
    for y in range(16,31):
        t=(y-16)/15
        cx = 16.0 + 0.8*t*t
        ring = 'o' if (y//2)%2==0 else 't'
        for dx in (-1,0,1):
            put(cx+dx, y, 'k' if dx!=0 else ring)
    # 根部一圈
    for x in range(14,20): put(x,31,'k')
    put(15,30,'k'); put(16,30,'k'); put(17,30,'k')
    # 冠点
    crown=(16.0,16)
    fronds = [
        (crown,(6,15),(1,24)),
        (crown,(5,10),(3,5)),
        (crown,(10,6),(8,1)),
        (crown,(15,5),(15,0)),
        (crown,(20,6),(22,1)),
        (crown,(25,10),(27,5)),
        (crown,(24,15),(31,24)),
    ]
    for (p0,p1,p2) in fronds:
        pts = bez(p0,p1,p2)
        for i,(x,y) in enumerate(pts):
            t = i/(len(pts)-1)
            put(x,y,'g')
            if 0.15 < t < 0.92:
                nxt = pts[min(i+1,len(pts)-1)]
                tx,ty = nxt[0]-x, nxt[1]-y
                ln = math.hypot(tx,ty) or 1
                nx,ny = -ty/ln, tx/ln
                leaf = 2 if t < 0.6 else 1
                for k in (1,2):
                    if k <= leaf:
                        put(x+nx*k, y+ny*k, 'g')
                        put(x-nx*k, y-ny*k, 'd' if k==2 else 'g')
    for (x,y) in [(15,18),(17,18),(16,19),(15,20),(17,20)]: put(x,y,'o')
    return [''.join(r) for r in g]
grid=gen()
SCALE=12
img=Image.new('RGBA',(32*SCALE+32,16+32*SCALE+30),(30,28,26,255))
d=ImageDraw.Draw(img)
for y,row in enumerate(grid):
    for x,ch in enumerate(row):
        c=PALETTE.get(ch)
        if c is None: continue
        d.rectangle([16+x*SCALE,16+y*SCALE,16+(x+1)*SCALE-1,16+(y+1)*SCALE-1],fill=c)
img.save('palm-try.png'); print('ok')

print("###GRID###")
for row in grid: print("    '%s'," % row)
