// 感知层：把世界状态压缩成紧凑的「观察摘要」（纯逻辑，无 DOM）。
import { TILE } from './config.js';
import { items, obstacles } from './world.js';

const DIRS = ['东', '东南', '南', '西南', '西', '西北', '北', '东北'];

function dirName(dx, dy) {
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI + 360;
  return DIRS[Math.round(deg / 45) % 8];
}

function distWord(d) {
  if (d < TILE) return '不到 1 格';
  return Math.round(d / TILE) + ' 格';
}

function facingVec(facing) {
  const m = {
    up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
    'up-left': [-0.707, -0.707], 'up-right': [0.707, -0.707],
    'down-left': [-0.707, 0.707], 'down-right': [0.707, 0.707],
  };
  const v = m[facing] || [0, 1];
  return { x: v[0], y: v[1] };
}

function spatialPhrase(dx, dy, name) {
  const d = Math.hypot(dx, dy);
  if (d < TILE) return `脚边有${name}`;
  return `${dirName(dx, dy)}边约${Math.round(d / TILE)}格有${name}`;
}

function obstacleName(kind) {
  if (kind === 'tree') return '一棵椰树';
  if (kind === 'wreck') return '一艘破船';
  return '一块礁石';
}

export function buildPerception(player, npc, recentEvents) {
  const dx = player.x - npc.x;
  const dy = player.y - npc.y;
  const dist = Math.hypot(dx, dy);
  const relDir = dirName(dx, dy);
  const nx = dist > 1 ? dx / dist : 0;
  const ny = dist > 1 ? dy / dist : 0;

  let speedWord;
  if (!player.moving) speedWord = '站着没动';
  else if (player.running) speedWord = '快速跑动';
  else speedWord = '慢慢走动';

  let moveWord = '';
  if (player.moving) {
    const approach = -(player.vx * nx + player.vy * ny);
    if (player.running && approach > 60) moveWord = '，快速朝你冲过来';
    else if (approach > 40) moveWord = '，正慢慢朝你靠近';
    else if (approach < -40) moveWord = '，正远离你';
    else moveWord = '，在你附近徘徊';
  }

  const pf = facingVec(player.facing);
  const dot = pf.x * nx + pf.y * ny;
  let faceWord = '';
  if (dot < -0.6) faceWord = '，正面向你';
  else if (dot > 0.6) faceWord = '，背对着你';

  const hand = player.item ? `手里拿着一个${player.item.name}` : '空着手';

  const lines = [];

  // 1) 自己：当前在做的事 + 与玩家的过往
  const received = npc.received.length ? `；玩家给过你 ${npc.received.length} 件东西` : '';
  lines.push(`[你自己] 你${npc.currentActivity || '在空地里站着'}${received}。`);

  // 2) 你周围：空间化地描述环境
  const around = [];
  for (const it of items) {
    if (Math.hypot(it.x - npc.x, it.y - npc.y) <= 4 * TILE) {
      around.push(spatialPhrase(it.x - npc.x, it.y - npc.y, it.name));
    }
  }
  for (const o of obstacles) {
    const cx = o.x + o.w / 2;
    const cy = o.y + o.h / 2;
    if (Math.hypot(cx - npc.x, cy - npc.y) <= 4 * TILE) {
      around.push(spatialPhrase(cx - npc.x, cy - npc.y, obstacleName(o.kind)));
    }
  }
  if (around.length) lines.push(`[你周围] ${around.slice(0, 4).join('；')}`);

  // 3) 玩家
  lines.push(`[玩家] 在你${relDir}方约${distWord(dist)}，${speedWord}${moveWord}${faceWord}；${hand}。`);

  // 4) 玩家附近
  const nearby = [];
  for (const it of items) {
    const d = Math.hypot(it.x - player.x, it.y - player.y);
    if (d <= 4 * TILE) nearby.push({ it, d });
  }
  nearby.sort((a, b) => a.d - b.d);
  if (nearby.length) {
    const parts = nearby.slice(0, 3).map((n) => {
      const where = n.d < TILE ? '玩家脚边' : `玩家${distWord(n.d)}外`;
      return `${n.it.name}（${where}）`;
    });
    lines.push(`[附近] ${parts.join('；')}`);
  }

  // 5) 最近发生
  if (recentEvents && recentEvents.length) {
    lines.push(`[最近发生] ${recentEvents.join('；')}`);
  }

  return lines.join('\n');
}
