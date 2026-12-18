// 纯逻辑冒烟测试：不依赖浏览器
import assert from 'node:assert';
import { TILE, PLAYER_SIZE, WIDTH, HEIGHT, SEA_ROWS } from '../js/config.js';
import { Player } from '../js/player.js';
import {
  obstacles,
  items,
  findGroundItemNear,
  isBlocked,
  removeGroundItem,
  dropGroundItem,
  nearestObject,
  randomReachablePoint,
} from '../js/world.js';
import { record, getEvents, resetLog, serialize } from '../js/log.js';
import { Npc } from '../js/npc.js';
import { buildPerception } from '../js/perception.js';
import { parseDecision } from '../js/brain.js';

// 1) 玩家向右移动
const p = new Player(6 * TILE, 6 * TILE);
const x0 = p.x;
p.update({ up: false, down: false, left: false, right: true, run: false }, 1);
assert.ok(p.x > x0, 'player 应向右移动');
assert.equal(p.moving, true, 'moving 应为 true');
assert.ok(['right', 'down-right', 'up-right'].includes(p.facing), '朝向应指向右方附近');

// 2) 边界/海：玩家不能走进海里
const q = new Player(200, SEA_ROWS * TILE + PLAYER_SIZE / 2);
const qy = q.y;
q.update({ up: true, down: false, left: false, right: false, run: false }, 1);
assert.ok(Math.abs(q.y - qy) < 1e-6, '玩家应被海挡住');

// 3) 障碍物与空地碰撞
const o = obstacles[0];
assert.equal(isBlocked({ x: o.x, y: o.y, w: o.w, h: o.h }), true, '障碍物瓦片应阻挡');
assert.equal(isBlocked({ x: 2 * TILE + 8, y: SEA_ROWS * TILE + 8, w: 16, h: 16 }), false, '沙滩空地应可通过');

// 4) 最近物品查找
const it = findGroundItemNear(items[0].x, items[0].y, TILE * 1.5);
assert.equal(it, items[0], '应找到最近的地面物品');

// 5) 捡起/放下改变地面物品数量
const picked = items[0];
const before = items.length;
removeGroundItem(picked);
assert.equal(items.length, before - 1, 'removeGroundItem 应移除一个');
dropGroundItem(picked, 100, 100);
assert.equal(items.length, before, 'dropGroundItem 应加回');

// 6) 日志记录与序列化
resetLog();
record('pickup', { item: '苹果' });
assert.equal(getEvents().length, 1);
assert.equal(getEvents()[0].type, 'pickup');
const parsed = JSON.parse(serialize());
assert.equal(parsed.events.length, 1, 'serialize 应输出合法 JSON');

// 7) 关注由 intent 决定 + 紧急反射
const npc = new Npc(400, 240, '陌生人');
// 关注玩家、无威胁 → watch
npc.focus = 'player';
npc.update({ x: 460, y: 240, vx: 0, vy: 0, running: false }, 0.1);
assert.equal(npc.mode, 'watch', '关注玩家且无威胁时应 watch');
// 玩家冲刺过来 → retreat（紧急反射覆盖）
const nx0 = npc.x;
npc.update({ x: npc.x + 80, y: npc.y, vx: -200, vy: 0, running: true }, 0.5);
assert.equal(npc.mode, 'retreat', '玩家冲刺时 NPC 应 retreat');
assert.ok(npc.x < nx0, 'NPC 应朝远离玩家的方向移动');
// 关注自己时，即使玩家靠近（无威胁），也应继续做自己的事
const npcSelf = new Npc(400, 240, 'X');
npcSelf.ownTarget = { x: 500, y: 240 };
npcSelf.update({ x: 460, y: 240, vx: 0, vy: 0, running: false }, 0.5);
assert.equal(npcSelf.mode, 'idle', '关注自己时玩家靠近（无威胁）应保持 idle');
assert.ok(npcSelf.x > 400, 'NPC 应继续朝自己的目标走');

// 8) 感知摘要
const summary = buildPerception(
  { x: 200, y: 200, vx: 0, vy: 0, running: false, moving: false, facing: 'right', item: null },
  new Npc(400, 240, 'X'),
  []
);
assert.ok(summary.includes('玩家'), '感知摘要应包含玩家描述');

// 9) 决策解析
assert.equal(parseDecision('{"intent":"hold"}').intent, 'hold');
assert.equal(parseDecision('```json\n{"intent":"approach"}\n```').intent, 'approach');

// 10) NPC 意图移动（需关注玩家）
const npc2 = new Npc(400, 240, 'X');
npc2.focus = 'player';
npc2.desiredDistance = 1.5 * TILE;
npc2.update({ x: 500, y: 240, vx: 0, vy: 0, running: false }, 0.5);
assert.ok(npc2.x > 400, 'desiredDistance 更近时 NPC 应靠近');

// 11) 面向/背对判断
const npc3 = new Npc(400, 240, 'X');
const faceSummary = buildPerception(
  { x: 200, y: 240, vx: 0, vy: 0, running: false, moving: false, facing: 'right', item: null },
  npc3,
  []
);
assert.ok(faceSummary.includes('正面向你'), '玩家朝向 NPC 时应为「正面向你」');
const awaySummary = buildPerception(
  { x: 200, y: 240, vx: 0, vy: 0, running: false, moving: false, facing: 'left', item: null },
  npc3,
  []
);
assert.ok(awaySummary.includes('背对着你'), '玩家背对 NPC 时应为「背对着你」');

// 12) 打字机式 speech
const npc4 = new Npc(400, 240, 'X');
npc4.startSpeech('你好', 0);
npc4.tickSpeech(0);
assert.equal(npc4.speech, '', 't=0 时应无文字');
npc4.tickSpeech(500);
assert.equal(npc4.speech, '你', '中途应逐字显示');
npc4.tickSpeech(10000);
assert.equal(npc4.speech, '你好', '结束后应显示完整');
npc4.tickSpeech(10000 + 6001);
assert.equal(npc4.speech, '', '展示 6 秒后应清空');

// 13) 自主行动：nearestObject / randomReachablePoint / wander 移动
const nearObj = nearestObject(6 * TILE, 12 * TILE, 6 * TILE);
assert.ok(nearObj, '附近应有可查看的物体');
const rp = randomReachablePoint(400, 240, 96);
assert.equal(isBlocked({ x: rp.x - 6, y: rp.y - 6, w: 12, h: 12 }), false, '随机点应可通过');
const npc5 = new Npc(400, 240, 'X');
npc5.ownTarget = { x: 500, y: 240 };
const xBefore5 = npc5.x;
npc5.update({ x: 40, y: 40, vx: 0, vy: 0, running: false }, 0.5);
assert.ok(npc5.x > xBefore5, 'idle 且有目标时 NPC 应朝目标移动');

console.log('✅ smoke test 全部通过');
