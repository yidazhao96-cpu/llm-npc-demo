// 世界状态：障碍物、地面物品、碰撞查询（无 DOM 依赖）
import { TILE, WIDTH, HEIGHT, SEA_ROWS } from './config.js';

export const obstacles = [
  { kind: 'tree', x: 4 * TILE, y: 3 * TILE, w: TILE, h: TILE },
  { kind: 'tree', x: 18 * TILE, y: 4 * TILE, w: TILE, h: TILE },
  { kind: 'tree', x: 7 * TILE, y: 10 * TILE, w: TILE, h: TILE },
  { kind: 'tree', x: 10 * TILE, y: 6 * TILE, w: TILE, h: TILE },
  { kind: 'rock', x: 15 * TILE, y: 9 * TILE, w: TILE, h: TILE },
  { kind: 'rock', x: 20 * TILE, y: 12 * TILE, w: TILE, h: TILE },
  { kind: 'wreck', x: 9 * TILE, y: 3 * TILE, w: 2 * TILE, h: TILE },
];

export const items = [
  { id: 'coconut', name: '椰子', color: '#8a5a2b', x: 5 * TILE, y: 7 * TILE },
  { id: 'pebble', name: '石子', color: '#8a8f98', x: 9 * TILE, y: 11 * TILE },
  { id: 'shell', name: '贝壳', color: '#f4a7c0', x: 12 * TILE, y: 4 * TILE },
  { id: 'driftwood', name: '浮木', color: '#c8a87a', x: 16 * TILE, y: 7 * TILE },
  { id: 'seaweed', name: '海藻', color: '#4f9a5a', x: 6 * TILE, y: 12 * TILE },
];

export const npcStart = { x: 13 * TILE, y: 8 * TILE };

// AABB 碰撞：世界边界 + 障碍物。rect = {x, y, w, h}（左上角）
export function isBlocked(rect) {
  if (rect.x < 0 || rect.y < SEA_ROWS * TILE || rect.x + rect.w > WIDTH || rect.y + rect.h > HEIGHT) {
    return true;
  }
  for (const o of obstacles) {
    if (
      rect.x < o.x + o.w &&
      rect.x + rect.w > o.x &&
      rect.y < o.y + o.h &&
      rect.y + rect.h > o.y
    ) {
      return true;
    }
  }
  return false;
}

// 返回范围内最近的地面物品，无则 null
export function findGroundItemNear(x, y, range) {
  let best = null;
  let bestD = range;
  for (const it of items) {
    const d = Math.hypot(it.x - x, it.y - y);
    if (d <= bestD) {
      bestD = d;
      best = it;
    }
  }
  return best;
}

export function removeGroundItem(it) {
  const i = items.indexOf(it);
  if (i >= 0) items.splice(i, 1);
}

export function dropGroundItem(it, x, y) {
  it.x = x;
  it.y = y;
  items.push(it);
}

// 找离 (x,y) 最近的可查看物体（地面物品或障碍物），无则 null
export function nearestObject(x, y, maxRange) {
  let best = null;
  let bestD = maxRange;
  for (const it of items) {
    const d = Math.hypot(it.x - x, it.y - y);
    if (d < bestD) {
      bestD = d;
      best = { x: it.x, y: it.y };
    }
  }
  for (const o of obstacles) {
    const cx = o.x + o.w / 2;
    const cy = o.y + o.h / 2;
    const d = Math.hypot(cx - x, cy - y);
    if (d < bestD) {
      bestD = d;
      best = { x: cx, y: cy };
    }
  }
  return best;
}

// 根据行动描述找「可调查的固定地点」，如「探索破船」→ 破船中心；无匹配则 null
export function findPointOfInterest(action) {
  const wreck = obstacles.find((o) => o.kind === 'wreck');
  if (wreck && /船|破船|船骸|船舱/.test(action)) {
    return { x: wreck.x + wreck.w / 2, y: wreck.y + wreck.h / 2 };
  }
  return null;
}

// 在 (x,y) 附近找一个可通过的随机点（用于 wander），找不到就返回原地
export function randomReachablePoint(x, y, range) {
  for (let i = 0; i < 20; i++) {
    const px = x + (Math.random() * 2 - 1) * range;
    const py = y + (Math.random() * 2 - 1) * range;
    if (px < TILE || py < TILE || px > WIDTH - TILE || py > HEIGHT - TILE) continue;
    if (!isBlocked({ x: px - 6, y: py - 6, w: 12, h: 12 })) return { x: px, y: py };
  }
  return { x, y };
}
