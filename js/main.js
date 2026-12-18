// 游戏入口：装配输入、反射/认知逻辑、渲染与日志
import { TILE, INTERACT_RANGE, WIDTH, HEIGHT, SEA_ROWS } from './config.js';
import { Player } from './player.js';
import { Npc } from './npc.js';
import { createInput } from './input.js';
import {
  items,
  obstacles,
  findGroundItemNear,
  removeGroundItem,
  dropGroundItem,
  nearestObject,
  randomReachablePoint,
  findPointOfInterest,
  npcStart,
} from './world.js';
import { record, serialize, getEvents } from './log.js';
import { chat } from './llm.js';
import { decide } from './brain.js';
import { openingOptions, dialogueTurn } from './dialogue.js';
import { resolveAction } from './action.js';
import { buildPerception } from './perception.js';
import { render } from './render.js';

const COG_INTERVAL = 8000;   // 定时（主动观察）间隔 ms
const COG_COOLDOWN = 4000;   // 两次思考最小间隔 ms
const IDLE_TIMEOUT = 30000;  // 无操作自动暂停思考 ms
const COG_HIGH_SIGNAL = new Set(['give', 'npc_retreat']); // 高信号事件跳过冷却
const DIALOGUE_START_RANGE = 3 * TILE;   // 搭话距离
const DIALOGUE_BREAK_RANGE = 4 * TILE;   // 走远自动结束对话

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const logEl = document.getElementById('log');
const statusEl = document.getElementById('status');
const thoughtEl = document.getElementById('npc-thought');
const downloadBtn = document.getElementById('download');
const testLlmBtn = document.getElementById('test-llm');
const toggleCogBtn = document.getElementById('toggle-cog');
const overlayEl = document.getElementById('overlay');
const toggleOverlayBtn = document.getElementById('toggle-overlay');
const dialogueEl = document.getElementById('dialogue');
const dialoguePromptEl = document.getElementById('dialogue-prompt');
const optionButtons = [...document.querySelectorAll('#dialogue-options .opt')];

const input = createInput();
const player = new Player(6 * TILE, 6 * TILE);
const npc = new Npc(npcStart.x, npcStart.y, '陌生人');
// NPC 比玩家早醒，已有一些发现（初始记忆）
npc.memory.push('我醒来时天已经亮了，浑身湿透，像是被海浪冲上来的。');
npc.memory.push('我在岛上转了一圈，没找到淡水，也没看到船。');

let last = performance.now();
let lastMove = { moving: false, running: false };
let lastNpcMode = npc.mode;
const t0 = performance.now();

// 思考开关 / 空闲
let cogOn = true;
let idlePaused = false;
let lastActivityAt = performance.now();

// 认知循环
let lastCogAt = -Infinity;
let cogBusy = false;

const npcSaid = []; // 最近 NPC 说过的话（防重复）
let lastSummary = '';

// 对话模式状态
let dialoguing = false;
let dialogHistory = [];
let dialogOptions = [];
const worldFacts = []; // 通过对话确立的世界事实/设定
const playerKnowledge = []; // 玩家从 NPC 那里了解到的事（「我对 NPC 的记忆」）
let npcPrompt = '';    // NPC 最近对玩家说的一句话（提问/招呼/提议）
const recentDialogue = [];   // 最近几轮对话（供自主模式了解上下文，防对话后发言脱节）
let lastAgreedAction = '';   // 上次对话约定的共同行动（供后续交互承接）
let pendingAction = null;    // 约定后要去执行的行动 { action, target }

function thinkingActive() {
  return cogOn && !idlePaused;
}

function fmtT() {
  return ((performance.now() - t0) / 1000).toFixed(1);
}

function describe(type, d) {
  switch (type) {
    case 'session': return '会话开始';
    case 'move_start': return d.run ? '开始跑动' : '开始走动';
    case 'move_stop': return '停下';
    case 'run_start': return '开始跑动';
    case 'run_stop': return '放慢到走动';
    case 'pickup': return `捡起了「${d.item}」`;
    case 'drop': return `放下了「${d.item}」`;
    case 'give': return `把「${d.item}」递给了 ${d.npc}`;
    case 'npc_notice': return `${npc.name} 注意到了你`;
    case 'npc_hold': return `${npc.name} 停下脚步，看着你`;
    case 'npc_retreat': return `${npc.name} 后退了一步`;
    case 'npc_relax': return `${npc.name} 不再关注你`;
    case 'npc_speak': return `${npc.name} 说：「${d.text}」`;
    case 'npc_mutter': return `${npc.name} 自言自语：「${d.text}」`;
    case 'npc_action': return `${npc.name} ${d.text}`;
    case 'npc_think': return `${npc.name} 心想：「${d.text}」`;
    case 'player_say': return `你说：「${d.text}」`;
    case 'dialogue_start': return '开始交谈';
    case 'dialogue_agree': return `你们约定：${d.action}`;
    case 'action_start': return `你们开始：${d.action}`;
    case 'action_result': return `行动结果：${d.text}`;
    case 'dialogue_end': return d.reason ? `结束交谈（${d.reason}）` : '结束交谈';
    case 'cog_toggle': return d.on ? '思考已开启' : '思考已关闭';
    case 'cog_pause': return '思考暂停（30 秒无操作）';
    case 'cog_resume': return '思考恢复';
    case 'llm_test': return '正在测试 LLM 连接…';
    case 'llm_reply': return `LLM 回复：${d.text}`;
    case 'llm_error': return `LLM 错误：${d.text}`;
    default: return type;
  }
}

function logEvent(type, data = {}) {
  record(type, { ...data, pos: { x: Math.round(player.x), y: Math.round(player.y) } });
  const line = document.createElement('div');
  line.className = 'log-line';
  line.innerHTML = `<span class="t">[${fmtT()}s]</span> <span class="evt">${describe(type, data)}</span>`;
  logEl.appendChild(line);
  while (logEl.children.length > 300) logEl.removeChild(logEl.firstChild);
  logEl.scrollTop = logEl.scrollHeight;
  if (['pickup', 'give', 'npc_retreat'].includes(type)) triggerCog(type);
}

const nearNpc = () => Math.hypot(npc.x - player.x, npc.y - player.y) < INTERACT_RANGE;

function pickUp(it) {
  removeGroundItem(it);
  player.item = it;
  logEvent('pickup', { item: it.name });
}

function dropItem() {
  const it = player.item;
  player.item = null;
  dropGroundItem(it, player.x, player.y);
  logEvent('drop', { item: it.name });
}

function giveItem() {
  const it = player.item;
  player.item = null;
  npc.received.push(it);
  logEvent('give', { item: it.name, npc: npc.name });
}

function handleInteract() {
  const e = input.wasPressed('KeyE');
  const q = input.wasPressed('KeyQ');
  const t = input.wasPressed('KeyT');
  if (e || q || t) markActivity();

  if (dialoguing) return; // 对话中暂停拾取/给予/放下

  if (e) {
    if (player.item) {
      if (nearNpc()) giveItem();
      else dropItem();
    } else {
      const it = findGroundItemNear(player.x, player.y, INTERACT_RANGE);
      if (it) pickUp(it);
    }
  }
  if (q && player.item) dropItem();
  if (t && Math.hypot(npc.x - player.x, npc.y - player.y) < DIALOGUE_START_RANGE) startDialogue();
}

function logMovement() {
  const m = { moving: player.moving, running: player.running };
  if (m.moving !== lastMove.moving) {
    logEvent(m.moving ? 'move_start' : 'move_stop', { run: m.running });
  } else if (m.running !== lastMove.running) {
    logEvent(m.running ? 'run_start' : 'run_stop');
  }
  lastMove = m;
}

function logNpc() {
  if (npc.mode !== lastNpcMode) {
    const from = lastNpcMode;
    const to = npc.mode;
    if (to === 'watch') logEvent(from === 'idle' ? 'npc_notice' : 'npc_hold');
    else if (to === 'retreat') logEvent('npc_retreat');
    else if (to === 'idle') logEvent('npc_relax');
    lastNpcMode = npc.mode;
  }
}

// ---------- 认知层 ----------

function reasonLabel(reason) {
  switch (reason) {
    case 'timer': return '这是一次主动观察，没有特别事件发生。';
    case 'pickup': return '刚刚发生：玩家捡起了一个东西。';
    case 'give': return '刚刚发生：玩家把一件东西递给了你。';
    case 'npc_retreat': return '刚刚发生：你后退了一步，和玩家拉开了一点距离。';
    default: return '';
  }
}

function eventPhrase(e) {
  switch (e.type) {
    case 'pickup': return `玩家捡起了「${e.item}」`;
    case 'drop': return `玩家放下了「${e.item}」`;
    case 'give': return `玩家把「${e.item}」递给了你`;
    default: return null;
  }
}

function recentEventsText() {
  const evs = getEvents();
  const out = [];
  const now = performance.now();
  for (let i = evs.length - 1; i >= 0 && out.length < 4; i--) {
    const phrase = eventPhrase(evs[i]);
    if (!phrase) continue;
    const agoSec = (now - evs[i].at) / 1000;
    if (agoSec > 20) break; // 只保留最近 20 秒的事件，避免补评旧账
    out.unshift(`${Math.max(0, Math.round(agoSec))} 秒前 ${phrase}`);
  }
  return out;
}

function triggerCog(reason) {
  if (!thinkingActive() || cogBusy || dialoguing || pendingAction) return;
  if (!COG_HIGH_SIGNAL.has(reason) && performance.now() - lastCogAt < COG_COOLDOWN) return;
  runCog(reason);
}

async function runCog(reason) {
  cogBusy = true;
  npc.thinking = true;
  try {
    const summary = buildPerception(player, npc, recentEventsText());
    const decision = await decide(summary, npc.memory, {
      reason: reasonLabel(reason),
      recentSaid: npcSaid.slice(-5),
      facts: worldFacts,
      recentDialogue: recentDialogue.slice(-6),
    });
    applyDecision(decision);
    updateOverlay(summary);
  } catch (err) {
    npcSayMeta(err);
  } finally {
    lastCogAt = performance.now();
    npc.thinking = false;
    cogBusy = false;
  }
}

function isMeaningfulSpeech(s) {
  const t = (s || '').trim();
  return t && !/^[.。…\s]+$/.test(t);
}

function isQuestion(t) {
  return /[？?]$/.test((t || '').trim());
}

// 打破第四面墙：API 出错时让 NPC 直接说出来
function npcMetaLine(err) {
  const status = err && err.status;
  if (status === 402) {
    return '……等等，给我供话的那东西好像欠费了，连不上了。你先自己待会儿。';
  }
  if (err && /超时|timeout|abort|网络|fetch/i.test(String((err && err.message) || err))) {
    return '……信号断了，我连不上「上面」了。';
  }
  return '……我脑子里那根线好像打结了，一时说不上来。';
}

function npcSayMeta(err) {
  const line = npcMetaLine(err);
  npc.startSpeech(line, performance.now());
  npcSaid.push(line);
  if (npcSaid.length > 8) npcSaid.shift();
  logEvent('npc_speak', { text: line });
  logEvent('llm_error', { text: String((err && err.message) || err) });
}

function applyDecision(d) {
  if (dialoguing) return; // 对话中，丢弃迟到的自主决策
  const activityMap = {
    approach: '正朝玩家靠近',
    retreat: '想和玩家拉开距离',
    follow: '跟着玩家、保持距离',
    hold: '站在原地观察',
    wander: '在营地里走动',
    examine: '在查看周围的东西',
  };
  npc.currentActivity = activityMap[d.intent] || '在空地里站着';
  // 关注由 intent 决定：玩家相关 → 关注玩家；wander/examine → 关注自己
  npc.focus = ['approach', 'retreat', 'follow', 'hold'].includes(d.intent) ? 'player' : 'self';

  const distMap = { approach: 1.5 * TILE, follow: 2.5 * TILE, retreat: 5 * TILE };
  if (d.intent === 'wander') {
    npc.desiredDistance = null;
    npc.ownTarget = randomReachablePoint(npc.x, npc.y, 3 * TILE);
  } else if (d.intent === 'examine') {
    npc.desiredDistance = null;
    npc.ownTarget = nearestObject(npc.x, npc.y, 6 * TILE) || randomReachablePoint(npc.x, npc.y, 3 * TILE);
  } else {
    npc.desiredDistance = typeof distMap[d.intent] === 'number' ? distMap[d.intent] : null;
    npc.ownTarget = null;
  }

  if (d.memory_update) {
    npc.memory.push(d.memory_update);
    if (npc.memory.length > 20) npc.memory.shift();
  }
  npc.lastThought = d.internal_thought || '';

  if (isMeaningfulSpeech(d.speech)) {
    npc.startSpeech(d.speech, performance.now());
    npcSaid.push(d.speech);
    if (npcSaid.length > 8) npcSaid.shift();
    logEvent('npc_speak', { text: d.speech });
    npcPrompt = d.speech;
  }
  if (isMeaningfulSpeech(d.mutter)) {
    npc.startMutter(d.mutter, performance.now());
    npcSaid.push(d.mutter);
    if (npcSaid.length > 8) npcSaid.shift();
    logEvent('npc_mutter', { text: d.mutter });
  }
  if (d.action) {
    npc.action = d.action;
    setTimeout(() => { if (npc.action === d.action) npc.action = ''; }, 4000);
    logEvent('npc_action', { text: `*${d.action}*` });
  }
  logEvent('npc_think', { text: d.internal_thought || '', intent: d.intent || 'hold' });
}

// ---------- 思考开关 / 空闲 ----------

function markActivity() {
  lastActivityAt = performance.now();
  if (idlePaused && cogOn) {
    idlePaused = false;
    logEvent('cog_resume');
  }
}

function updateCogButton() {
  toggleCogBtn.textContent = cogOn ? '思考：开' : '思考：关';
}

toggleCogBtn.addEventListener('click', () => {
  cogOn = !cogOn;
  updateCogButton();
  if (cogOn) {
    idlePaused = false;
    lastActivityAt = performance.now();
  }
  logEvent('cog_toggle', { on: cogOn });
});

toggleOverlayBtn.addEventListener('click', () => {
  overlayEl.hidden = !overlayEl.hidden;
});

function updateOverlay(summary) {
  lastSummary = summary;
  const mem = npc.memory.length
    ? npc.memory.map((m, i) => `${i + 1}. ${m}`).join('\n')
    : '（还没有）';
  overlayEl.textContent = `—— 观察摘要（喂给 LLM） ——\n${summary}\n\n—— NPC 记忆 ——\n${mem}`;
}

// ---------- 对话模式 ----------

function setOptions(opts) {
  dialogOptions = opts;
  optionButtons.forEach((btn, i) => {
    if (opts[i]) {
      btn.textContent = opts[i];
      btn.hidden = false;
    } else {
      btn.hidden = true;
    }
  });
}

function clearOptions() {
  dialogOptions = [];
  optionButtons.forEach((btn) => { btn.hidden = true; });
}

function setPrompt(text) {
  dialoguePromptEl.textContent = text;
}

async function startDialogue() {
  dialoguing = true;
  dialogHistory = [];
  npc.focus = 'player';
  npc.ownTarget = null;
  npc.desiredDistance = null;
  dialogueEl.hidden = false;
  clearOptions();
  setPrompt(`${npc.name} 看向你，等你开口……`);
  npc.thinking = true;
  logEvent('dialogue_start');
  try {
    const summary = buildPerception(player, npc, recentEventsText());
    const opts = await openingOptions({
      summary,
      knowledge: playerKnowledge,
      facts: worldFacts,
      npcLast: npcPrompt,
      recentDialogue: recentDialogue.slice(-6),
    });
    if (!dialoguing) return;
    setOptions(opts);
    setPrompt('你想说什么？');
  } catch (err) {
    npcSayMeta(err);
    endDialogue('出错');
  } finally {
    npc.thinking = false;
  }
}

async function sendPlayerLine(text) {
  if (!dialoguing) return;
  clearOptions();
  setPrompt(`${npc.name} 在想……`);
  npc.thinking = true;
  logEvent('player_say', { text });
  try {
    const d = await dialogueTurn(dialogHistory, text, worldFacts);
    const npcSpeech = (d.npc && d.npc.speech) || '';
    const thought = (d.npc && d.npc.internal_thought) || '';
    const memory = (d.npc && d.npc.memory_update) || '';
    const options = d.player_options || [];
    const endConv = d.end_conversation === true;
    const nextAction = (d.next_action || '').trim();
    const newFacts = Array.isArray(d.new_facts) ? d.new_facts : [];

    // 先保存状态（对话确实发生了，即使玩家此刻已结束对话也要保存，避免丢信息）
    for (const f of newFacts) {
      if (f && !worldFacts.includes(f)) worldFacts.push(f);
    }
    if (memory) {
      npc.memory.push(memory);
      if (npc.memory.length > 20) npc.memory.shift();
    }
    if (thought) npc.lastThought = thought;
    dialogHistory.push({ role: 'player', content: text });
    dialogHistory.push({ role: 'npc', content: npcSpeech });
    if (isMeaningfulSpeech(npcSpeech)) {
      if (!playerKnowledge.includes(npcSpeech)) playerKnowledge.push(npcSpeech);
      if (playerKnowledge.length > 12) playerKnowledge.shift();
      recentDialogue.push(`玩家：「${text}」`);
      recentDialogue.push(`你：「${npcSpeech}」`);
      if (recentDialogue.length > 6) recentDialogue.splice(0, recentDialogue.length - 6);
    }

    if (!dialoguing) return; // 对话已结束：只保存，不再显示

    if (isMeaningfulSpeech(npcSpeech)) {
      npc.startSpeech(npcSpeech, performance.now());
      npcSaid.push(npcSpeech);
      if (npcSaid.length > 8) npcSaid.shift();
      logEvent('npc_speak', { text: npcSpeech });
      npcPrompt = npcSpeech;
    }
    if (thought) {
      logEvent('npc_think', { text: thought, intent: 'dialogue' });
    }
    if (endConv) {
      if (nextAction) {
        lastAgreedAction = nextAction;
        logEvent('dialogue_agree', { action: nextAction });
      }
      setPrompt(nextAction ? `（你们约定：${nextAction}）` : '（这次对话就到这里）');
      setTimeout(() => {
        if (dialoguing) endDialogue('话题结束');
        if (nextAction) startPendingAction(nextAction);
      }, isMeaningfulSpeech(npcSpeech) ? 5000 : 1500);
    } else {
      setOptions(options);
      setPrompt(npcSpeech ? `「${npcSpeech}」` : `${npc.name} 看着你，等你说话`);
    }
  } catch (err) {
    npcSayMeta(err);
    endDialogue('出错');
  } finally {
    npc.thinking = false;
  }
}

function endDialogue(reason) {
  if (!dialoguing) return;
  dialoguing = false;
  dialogHistory = [];
  dialogOptions = [];
  dialogueEl.hidden = true;
  clearOptions();
  lastCogAt = performance.now(); // 结束后别立刻触发自主思考，留缓冲（防止带旧上下文发言）
  logEvent('dialogue_end', { reason });
}

// ---------- 共同行动：调查/探索 ----------

function spawnItem(name, color, atPoint) {
  if (items.some((it) => it.name === name)) return; // 去重，避免重复刷出同名物品
  const x = Math.max(TILE, Math.min(WIDTH - TILE, atPoint.x + (Math.random() - 0.5) * 1.5 * TILE));
  const y = Math.max(SEA_ROWS * TILE, Math.min(HEIGHT - TILE, atPoint.y + (Math.random() - 0.5) * 1.5 * TILE));
  items.push({ id: 'spawn_' + Math.random().toString(36).slice(2), name, color, x, y });
}

function startPendingAction(action) {
  logEvent('action_start', { action });
  const target = findPointOfInterest(action);
  if (target) {
    pendingAction = { action, target };
    npc.focus = 'self';
    npc.ownTarget = target; // NPC 走到目标地点再调查
  } else {
    resolveAndApplyAction(action, { x: npc.x, y: npc.y });
  }
}

async function resolveAndApplyAction(action, atPoint) {
  try {
    const result = await resolveAction(action, {
      facts: worldFacts,
      recentDialogue: recentDialogue.slice(-6),
    });
    for (const f of result.new_facts || []) {
      if (f && !worldFacts.includes(f)) worldFacts.push(f);
    }
    for (const it of result.found_items || []) {
      if (it && it.name) spawnItem(it.name, it.color || '#999', atPoint);
    }
    if (result.narrative) logEvent('action_result', { text: result.narrative });
    const line = result.npc_speech || '';
    if (isMeaningfulSpeech(line)) {
      npc.startSpeech(line, performance.now());
      npcSaid.push(line);
      if (npcSaid.length > 8) npcSaid.shift();
      logEvent('npc_speak', { text: line });
    }
  } catch (err) {
    npcSayMeta(err);
  }
}

optionButtons.forEach((btn, i) => {
  btn.addEventListener('click', () => {
    if (!dialoguing) return;
    const text = dialogOptions[i];
    if (text) sendPlayerLine(text);
  });
});

// ---------- HUD ----------

function interactHint() {
  if (player.item) {
    return nearNpc()
      ? `E 把「${player.item.name}」给 ${npc.name}`
      : `E/Q 放下「${player.item.name}」`;
  }
  const it = findGroundItemNear(player.x, player.y, INTERACT_RANGE);
  return it ? `E 捡起「${it.name}」` : null;
}

function updateHud() {
  const modeText = { idle: '未注意你', watch: '看着你', retreat: '保持距离' }[npc.mode] || npc.mode;
  const cogText = !cogOn ? '思考关' : (idlePaused ? '思考暂停（空闲）' : '思考中');
  statusEl.textContent =
    `手持: ${player.item ? player.item.name : '（空）'} · ${npc.name}: ${modeText} · 已收到 ${npc.received.length} 件 · ${cogText}`;
  thoughtEl.textContent = npc.lastThought ? `💭 ${npc.lastThought}` : '';
}

function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;

  if (input.up || input.down || input.left || input.right || input.run) markActivity();

  player.update(input, dt);
  npc.update(player, dt);
  npc.tickSpeech(now);
  npc.tickMutter(now);
  handleInteract();

  if (input.wasPressed('Escape') && dialoguing) endDialogue('按 Esc');
  if (dialoguing && Math.hypot(npc.x - player.x, npc.y - player.y) > DIALOGUE_BREAK_RANGE) endDialogue('走远');

  logMovement();
  logNpc();

  if (thinkingActive() && now - lastActivityAt > IDLE_TIMEOUT) {
    idlePaused = true;
    logEvent('cog_pause');
  }

  if (!dialoguing && !pendingAction && thinkingActive() && now - lastCogAt >= COG_INTERVAL) triggerCog('timer');

  // 共同行动：NPC 走到约定地点后执行调查
  if (pendingAction) {
    npc.focus = 'self';
    npc.ownTarget = pendingAction.target;
    const pd = Math.hypot(npc.x - pendingAction.target.x, npc.y - pendingAction.target.y);
    if (pd < 1.5 * TILE) {
      const { action, target } = pendingAction;
      pendingAction = null;
      resolveAndApplyAction(action, target);
    }
  }

  updateHud();
  render(ctx, { player, npc, items, obstacles, interactHint: interactHint() });
  input.clearPressed();
  requestAnimationFrame(loop);
}

downloadBtn.addEventListener('click', () => {
  const blob = new Blob([serialize()], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `npc-demo-log-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

testLlmBtn.addEventListener('click', async () => {
  testLlmBtn.disabled = true;
  logEvent('llm_test');
  try {
    const data = await chat([{ role: 'user', content: '用一句话介绍你自己' }]);
    const reply = data.choices?.[0]?.message?.content ?? JSON.stringify(data);
    logEvent('llm_reply', { text: reply });
  } catch (err) {
    logEvent('llm_error', { text: String((err && err.message) || err) });
  } finally {
    testLlmBtn.disabled = false;
  }
});

logEvent('session');
requestAnimationFrame(loop);
