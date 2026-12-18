// Canvas 渲染（DOM 依赖）。Phase 0 用程序绘制的占位图形，后续可替换为真实素材。
import { TILE, COLS, ROWS, WIDTH, HEIGHT, PLAYER_SIZE, SEA_ROWS } from './config.js';
import { drawSprite, getCharacterSprite } from './sprites.js';

const FACING_VEC = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
  'up-left': [-0.707, -0.707],
  'up-right': [0.707, -0.707],
  'down-left': [-0.707, 0.707],
  'down-right': [0.707, 0.707],
};

export function render(ctx, s) {
  drawGround(ctx);
  for (const o of s.obstacles) drawObstacle(ctx, o);
  for (const it of s.items) drawItem(ctx, it);
  drawNpc(ctx, s.npc);
  drawPlayer(ctx, s.player);
  drawNpcBubbles(ctx, s.npc);
  drawNpcAction(ctx, s.npc);
  if (s.interactHint) drawHint(ctx, s.player, s.interactHint);
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

let _groundCanvas = null;

// 程序化生成地面（海 + 沙滩 + 岸线 + 暗角），只算一次缓存；沙滩用哈希噪声，非平铺、无网格感
function getGroundCanvas() {
  if (_groundCanvas) return _groundCanvas;
  const cv = document.createElement('canvas');
  cv.width = WIDTH;
  cv.height = HEIGHT;
  const c = cv.getContext('2d');
  const img = c.createImageData(WIDTH, HEIGHT);
  const d = img.data;
  const SEA = [46, 95, 128];
  const SEA_L = [79, 143, 176];
  const FOAM = [205, 225, 232];
  const SAND = [217, 193, 138];
  const SAND_D = [194, 167, 110];
  const SAND_DD = [168, 140, 86];
  const hash = (x, y) => {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
  };
  const shoreY = SEA_ROWS * TILE;
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      let col;
      if (y < shoreY) {
        const wave = Math.sin(x * 0.045 + y * 0.12) + Math.sin(x * 0.09 - y * 0.06 + 1.7);
        if (wave > 1.35) col = FOAM;
        else if (wave > 0.25) col = SEA_L;
        else col = SEA;
      } else {
        const n = hash(x, y) % 100;
        col = n < 2 ? SAND_DD : (n < 7 ? SAND_D : SAND);
      }
      const i = (y * WIDTH + x) * 4;
      d[i] = col[0];
      d[i + 1] = col[1];
      d[i + 2] = col[2];
      d[i + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  // 海岸线浪花
  c.fillStyle = 'rgba(255,255,255,0.5)';
  c.fillRect(0, shoreY - 2, WIDTH, 4);
  // 暗角氛围（饥荒式孤寂感）
  const g = c.createRadialGradient(WIDTH / 2, HEIGHT / 2, HEIGHT * 0.3, WIDTH / 2, HEIGHT / 2, WIDTH * 0.72);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.34)');
  c.fillStyle = g;
  c.fillRect(0, 0, WIDTH, HEIGHT);
  _groundCanvas = cv;
  return cv;
}

function drawGround(ctx) {
  ctx.drawImage(getGroundCanvas(), 0, 0);
}

function drawObstacle(ctx, o) {
  const cx = o.x + o.w / 2;
  const cy = o.y + o.h / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 10, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const name = o.kind === 'tree' ? 'palm' : o.kind;
  const size = o.kind === 'tree' ? 46 : (o.kind === 'wreck' ? 66 : 32);
  drawSprite(ctx, name, cx, cy, size);
}

function drawItem(ctx, it) {
  const x = it.x;
  const y = it.y;
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 6, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (!drawSprite(ctx, it.id, x, y, 22)) {
    // 无对应精灵的动态物品（纸条/无线电等）：退回色块
    ctx.fillStyle = it.color;
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = '10px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(it.name, x, y - 13);
}

function drawNpc(ctx, npc) {
  const s = PLAYER_SIZE;
  const x = npc.x;
  const y = npc.y;
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.beginPath();
  ctx.ellipse(x, y + 7, s * 0.5, s * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  const { name, mirror } = getCharacterSprite('npc', npc.facing);
  drawSprite(ctx, name, x, y, s + 8, mirror);
  // 头顶标记：?=未注意  !=注意到/后退
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(npc.thinking ? '…' : (npc.mode === 'idle' ? '?' : '!'), x, y - s / 2 - 8);
  ctx.font = '10px ui-monospace, monospace';
  ctx.fillStyle = '#e8d8f8';
  ctx.fillText(npc.name, x, y + s / 2 + 14);
  if (npc.received && npc.received.length) {
    ctx.fillText('收到: ' + npc.received.map((i) => i.name).join('、'), x, y + s / 2 + 26);
  }
}

function drawPlayer(ctx, p) {
  const s = PLAYER_SIZE;
  const x = p.x;
  const y = p.y;
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.beginPath();
  ctx.ellipse(x, y + 7, s * 0.5, s * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  const { name, mirror } = getCharacterSprite('player', p.facing);
  drawSprite(ctx, name, x, y, s + 8, mirror);
  if (p.item) {
    ctx.fillStyle = p.item.color;
    ctx.beginPath();
    ctx.arc(x + s / 2 + 3, y - s / 2 - 1, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '9px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(p.item.name, x + s / 2 + 8, y - s / 2 + 3);
  }
}

function drawHint(ctx, player, text) {
  ctx.font = '11px ui-monospace, monospace';
  const w = ctx.measureText(text).width + 12;
  const x = player.x;
  const y = player.y + PLAYER_SIZE / 2 + 18; // 脚下方的提示条顶部
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  rr(ctx, x - w / 2, y, w, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y + 13);
}

function wrapText(ctx, text, maxW) {
  const chars = Array.from(text);
  const lines = [];
  let line = '';
  for (const ch of chars) {
    if (ch === '\n') { lines.push(line); line = ''; continue; }
    if (line && ctx.measureText(line + ch).width > maxW) { lines.push(line); line = ch; }
    else line += ch;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

function drawBubble(ctx, x, y, text, bg, fg) {
  ctx.font = '11px ui-monospace, monospace';
  const maxW = 200;
  const lines = wrapText(ctx, text, maxW);
  const lineH = 14;
  const pad = 7;
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + pad * 2;
  const h = lines.length * lineH + pad * 2;
  const bx = x - w / 2;
  const by = y - h - 6;
  ctx.fillStyle = bg;
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1;
  rr(ctx, bx, by, w, h, 6);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 4, by + h);
  ctx.lineTo(x, by + h + 6);
  ctx.lineTo(x + 4, by + h);
  ctx.closePath();
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  lines.forEach((l, i) => ctx.fillText(l, x, by + pad + i * lineH + 10));
}

function drawNpcBubbles(ctx, npc) {
  const topY = npc.y - PLAYER_SIZE / 2 - 14;
  if (npc.speech) drawBubble(ctx, npc.x, topY, npc.speech, '#ffffff', '#1d1f22');
  else if (npc.mutter) drawBubble(ctx, npc.x, topY, npc.mutter, '#e2d8c4', '#4a4135');
}

function drawNpcAction(ctx, npc) {
  if (!npc.action) return;
  const text = `*${npc.action}*`;
  ctx.font = '11px ui-monospace, monospace';
  const lines = wrapText(ctx, text, 220);
  const x = npc.x;
  const baseY = npc.y + PLAYER_SIZE / 2 + 40;
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  lines.forEach((l, i) => ctx.strokeText(l, x, baseY + i * 14));
  ctx.fillStyle = '#e8d8f8';
  lines.forEach((l, i) => ctx.fillText(l, x, baseY + i * 14));
}
