#!/usr/bin/env python3
# 渲染像素 sprite 预览图（24×24）
from PIL import Image, ImageDraw

PALETTE = {
    '.': None,            # 透明
    'k': (23, 19, 16),    # 近黑
    'w': (242, 236, 216), # 米白
    's': (217, 193, 138), # 沙滩
    'e': (194, 167, 110), # 沙阴影
    't': (109, 74, 42),   # 深棕
    'o': (168, 120, 74),  # 浅棕
    'g': (79, 138, 58),   # 叶绿
    'd': (46, 92, 44),    # 深绿
    'u': (46, 95, 128),   # 海水深
    'a': (79, 143, 176),  # 海水浅
    'r': (158, 59, 50),   # 暗红
    'y': (224, 168, 58),  # 暖黄
    'n': (138, 138, 154), # 灰
    'c': (206, 148, 110), # 肤色
    'b': (84, 110, 150),  # 蓝灰
}

SPRITES = {
    'coconut': [
        '........................',
        '........................',
        '............o...........',
        '........ooooooooo.......',
        '......ooooooooooooo.....',
        '.....ooooooooookoooo....',
        '....ooowwoooooooookooo...',
        '....ooowooooooooooooo...',
        '...ooooooooooooookooooo..',
        '...ooooooooooooooooooo..',
        '...ooooooooooooooooooo..',
        '...ooooooooooooooooooo..',
        '..ooooooooooooooooooooo.',
        '...ooooooooooooooooooo..',
        '...ooooooooooooooooooo..',
        '...ooooooooooooooooooo..',
        '...ooooooooooooooooooo..',
        '....ooooooooooooooooo...',
        '....ooooooooooooooooo...',
        '.....ooooooooooooooo....',
        '......ooooooooooooo.....',
        '........ooooooooo.......',
        '............o...........',
        '........................',
    ],
    'palm': [
        '........................',
        '........................',
        '..........ggg...........',
        '.........gggggg.........',
        '..g.....ggggggg....g....',
        '.g.g...ggggggggg...g.g..',
        '.gggg.ggggggggggg.gggg..',
        '..ggggggggggggggggggg...',
        '....ggggggggggggggg.....',
        '......ggg.....ggg.......',
        '.......oo.....oo........',
        '.......oo.....oo........',
        '........tttt............',
        '.........tt.............',
        '.........tt.............',
        '.........tt.............',
        '.........tt.............',
        '.........tt.............',
        '........ttt.............',
        '........ttt.............',
        '........ttt.............',
        '........ttt.............',
        '........ttt.............',
        '........ttt.............',
    ],
}

SCALE = 6
CELL = SCALE
GAP = 44
LABEL_H = 26

def render_sheet(path):
    names = list(SPRITES.keys())
    gw = len(SPRITES[names[0]][0])
    gh = len(SPRITES[names[0]])
    w = len(names) * (gw * CELL + GAP) + GAP
    h = gh * CELL + LABEL_H + GAP + 40 + GAP + 80
    img = Image.new('RGBA', (w, h), (30, 28, 26, 255))
    dr = ImageDraw.Draw(img)

    for i, name in enumerate(names):
        ox = GAP + i * (gw * CELL + GAP)
        oy = GAP
        dr.rectangle([ox, oy, ox + gw * CELL - 1, oy + gh * CELL - 1], fill=(45, 42, 38, 255))
        grid = SPRITES[name]
        for y, row in enumerate(grid):
            for x, ch in enumerate(row):
                c = PALETTE.get(ch)
                if c is None:
                    continue
                dr.rectangle(
                    [ox + x * CELL, oy + y * CELL, ox + (x + 1) * CELL - 1, oy + (y + 1) * CELL - 1],
                    fill=c,
                )
        dr.text((ox, oy + gh * CELL + 6), name, fill=(220, 215, 200, 255))

    py = gh * CELL + LABEL_H + GAP + 40
    dr.text((GAP, py), '调色板', fill=(220, 215, 200, 255))
    keys = [k for k in PALETTE if k != '.']
    px = GAP
    for k in keys:
        c = PALETTE[k]
        dr.rectangle([px, py + 20, px + 24, py + 44], fill=c or (0, 0, 0, 255), outline=(80, 78, 74, 255))
        dr.text((px + 4, py + 48), k, fill=(220, 215, 200, 255))
        px += 40

    img.save(path)
    print('saved', path)

render_sheet('sprite-preview.png')
