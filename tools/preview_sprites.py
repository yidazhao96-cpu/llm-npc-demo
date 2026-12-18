from PIL import Image, ImageDraw
import json
d = json.load(open('tools/sprites.json'))
SP = d['SPRITES']; PAL = d['PALETTE']
SCALE = 3
names = list(SP.keys())
cols = 5
CELL = 34 * SCALE  # 最大 34
rows = (len(names)+cols-1)//cols
img = Image.new('RGBA', (cols*(CELL+16)+16, rows*(CELL+30)+16), (32,30,28,255))
dr = ImageDraw.Draw(img)
for i, nm in enumerate(names):
    g = SP[nm]
    cx = 16 + (i%cols)*(CELL+16) + CELL//2
    cy = 16 + (i//cols)*(CELL+30) + CELL//2
    w = len(g[0])*SCALE; h = len(g)*SCALE
    ox = cx - w//2; oy = cy - h//2
    for y,row in enumerate(g):
        for x,ch in enumerate(row):
            c = PAL.get(ch)
            if not c: continue
            # hex -> rgb
            r=int(c[1:3],16); gg=int(c[3:5],16); b=int(c[5:7],16)
            dr.rectangle([ox+x*SCALE, oy+y*SCALE, ox+(x+1)*SCALE-1, oy+(y+1)*SCALE-1], fill=(r,gg,b))
    dr.text((16+(i%cols)*(CELL+16), oy+h+2), nm, fill=(200,195,185))
img.save('sprite-sheet.png')
print('saved sprite-sheet.png', len(names), 'sprites')
